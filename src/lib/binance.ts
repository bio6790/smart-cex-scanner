// ─────────────────────────────────────────────────────────────────────────────
// Binance public market-data client (REST).
// Public data only — no API keys, no trading permissions, no secrets.
// Official Binance hosts are tried in order; the first reachable one wins.
//   Spot:   data-api.binance.vision (global public-data host) → www.binance.com → api.binance.com
//   USDⓈ-M: www.binance.com/fapi → fapi.binance.com
//   COIN-M: www.binance.com/dapi → dapi.binance.com
// ─────────────────────────────────────────────────────────────────────────────

import type { Kline, MarketRecord, MarketType, Timeframe } from './types';

export const REST_BASES: Record<MarketType, string[]> = {
  SPOT: [
    'https://data-api.binance.vision/api/v3',
    'https://www.binance.com/api/v3',
    'https://api.binance.com/api/v3',
  ],
  'USDT-M': [
    'https://www.binance.com/fapi/v1',
    'https://fapi.binance.com/fapi/v1',
  ],
  'COIN-M': [
    'https://www.binance.com/dapi/v1',
    'https://dapi.binance.com/dapi/v1',
  ],
};

export const WS_URLS: Record<MarketType, string[]> = {
  SPOT: [
    'wss://data-stream.binance.vision/ws/!miniTicker@arr',
    'wss://stream.binance.com:9443/ws/!miniTicker@arr',
  ],
  'USDT-M': ['wss://fstream.binance.com/ws/!miniTicker@arr'],
  'COIN-M': ['wss://dstream.binance.com/ws/!miniTicker@arr'],
};

const USD_QUOTES = new Set(['USDT', 'USDC', 'USD', 'BUSD', 'FDUSD', 'TUSD', 'DAI']);

async function fetchJson<T>(urls: string[], path: string, timeoutMs = 15000): Promise<T> {
  let lastError: unknown = null;
  for (const base of urls) {
    try {
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), timeoutMs);
      const res = await fetch(`${base}${path}`, { signal: ctrl.signal, cache: 'no-store' });
      clearTimeout(timer);
      if (!res.ok) throw new Error(`HTTP ${res.status} from ${base}`);
      const text = await res.text();
      // Binance geo-restriction returns HTTP 200 with {code:0,msg:"Service unavailable..."}
      const json = JSON.parse(text) as Record<string, unknown>;
      if (json && typeof json === 'object' && 'code' in json && 'msg' in json && json.code === 0) {
        throw new Error(String(json.msg));
      }
      return json as T;
    } catch (err) {
      lastError = err;
    }
  }
  throw lastError instanceof Error ? lastError : new Error(`All Binance hosts failed for ${path}`);
}

/** Split a Binance symbol into base/quote assets using known quote suffixes. */
export function splitSymbol(symbol: string, marketType: MarketType): { base: string; quote: string } {
  const clean = symbol.replace(/_PERP$/, '').replace(/_(\d{6})$/, '');
  const quotes = [
    'USDT', 'USDC', 'FDUSD', 'BUSD', 'TUSD', 'DAI', 'USD', 'BTC', 'ETH', 'BNB',
    'EUR', 'TRY', 'BRL', 'GBP', 'IDR', 'ARS', 'MXN', 'ZAR', 'NGN', 'RUB', 'UAH',
    'PLN', 'THB', 'VND', 'PHP', 'MYR', 'SGD', 'HKD', 'TWD', 'JPY', 'KRW', 'AUD',
    'CAD', 'NZD', 'CHF', 'SEK', 'NOK', 'DKK', 'CZK', 'HUF', 'ILS', 'AED', 'SAR',
    'QAR', 'KWD', 'ISK', 'HRK', 'RON', 'BGN', 'EGP', 'KES', 'GHS', 'XOF', 'CLP',
    'COP', 'PEN', 'UYU', 'NGN', 'BUSD', 'USDP',
  ];
  for (const q of quotes) {
    if (clean.endsWith(q) && clean.length > q.length) {
      return { base: clean.slice(0, -q.length), quote: q };
    }
  }
  // Unknown suffix: never guess USDT/USD — label honestly (volumeUsd stays null).
  return { base: clean, quote: marketType === 'COIN-M' ? 'USD' : '—' };
}

interface RawTicker24h {
  symbol: string;
  lastPrice: string;
  priceChange: string;
  priceChangePercent: string;
  openPrice: string;
  highPrice: string;
  lowPrice: string;
  volume: string;
  quoteVolume: string;
  closeTime: number;
}

export function normalizeTicker(raw: RawTicker24h, marketType: MarketType, now = Date.now()): MarketRecord {
  const { base, quote } = splitSymbol(raw.symbol, marketType);
  const quoteVolume = Number(raw.quoteVolume) || 0;
  const volumeUsd = USD_QUOTES.has(quote) ? quoteVolume : null;
  return {
    id: `${marketType}:${raw.symbol}`,
    exchange: 'Binance',
    marketType,
    symbol: raw.symbol,
    baseAsset: base,
    quoteAsset: quote,
    price: Number(raw.lastPrice) || 0,
    priceChange: Number(raw.priceChange) || 0,
    priceChangePercent: Number(raw.priceChangePercent) || 0,
    openPrice: Number(raw.openPrice) || 0,
    high24h: Number(raw.highPrice) || 0,
    low24h: Number(raw.lowPrice) || 0,
    volume: Number(raw.volume) || 0,
    quoteVolume,
    volumeUsd,
    volumeChangePercent: null,
    fundingRate: null,
    markPrice: null,
    openInterest: null,
    updatedAt: raw.closeTime || now,
  };
}

/** Normalize a Binance 24hrMiniTicker WebSocket event into a partial update. */
export function normalizeMiniTicker(
  raw: Record<string, unknown>,
  marketType: MarketType,
): Partial<MarketRecord> & { symbol: string } | null {
  const symbol = String(raw.ps ?? raw.s ?? '');
  if (!symbol) return null;
  const num = (v: unknown) => (v === undefined || v === null ? null : Number(v));
  const price = num(raw.c);
  if (price === null || Number.isNaN(price)) return null;
  const { base, quote } = splitSymbol(symbol, marketType);
  const quoteVolume = num(raw.q) ?? 0;
  return {
    id: `${marketType}:${symbol}`,
    symbol,
    baseAsset: base,
    quoteAsset: quote,
    price,
    openPrice: num(raw.o) ?? 0,
    high24h: num(raw.h) ?? 0,
    low24h: num(raw.l) ?? 0,
    volume: num(raw.v) ?? 0,
    quoteVolume,
    volumeUsd: USD_QUOTES.has(quote) ? quoteVolume : null,
    priceChangePercent: num(raw.P) ?? 0,
    updatedAt: num(raw.E) ?? Date.now(),
  };
}

export async function fetchTickers(marketType: MarketType): Promise<MarketRecord[]> {
  const raw = await fetchJson<RawTicker24h[]>(REST_BASES[marketType], '/ticker/24hr');
  const now = Date.now();
  return raw.map((r) => normalizeTicker(r, marketType, now));
}

export async function fetchKlines(marketType: MarketType, symbol: string, interval: Timeframe, limit = 100): Promise<Kline[]> {
  const raw = await fetchJson<unknown[][]>(
    REST_BASES[marketType],
    `/klines?symbol=${encodeURIComponent(symbol)}&interval=${interval}&limit=${limit}`,
  );
  return raw.map((k) => ({
    openTime: Number(k[0]),
    open: Number(k[1]),
    high: Number(k[2]),
    low: Number(k[3]),
    close: Number(k[4]),
    volume: Number(k[5]),
    quoteVolume: Number(k[7]),
    closeTime: Number(k[6]),
    trades: Number(k[8]),
  }));
}

export interface FundingRow {
  symbol: string;
  markPrice: number;
  indexPrice: number;
  lastFundingRate: number;
  nextFundingTime: number;
  time: number;
}

export async function fetchFunding(marketType: 'USDT-M' | 'COIN-M'): Promise<FundingRow[]> {
  const raw = await fetchJson<Record<string, unknown>[]>(REST_BASES[marketType], '/premiumIndex');
  return raw
    .map((r) => ({
      symbol: String(r.symbol ?? ''),
      markPrice: Number(r.markPrice ?? 0),
      indexPrice: Number(r.indexPrice ?? 0),
      lastFundingRate: Number(r.lastFundingRate ?? 0),
      nextFundingTime: Number(r.nextFundingTime ?? 0),
      time: Number(r.time ?? 0),
    }))
    .filter((r) => r.symbol);
}

export interface OpenInterestRow {
  symbol: string;
  openInterest: number; // contracts (base-asset units for USDT-M; USD contracts for COIN-M)
  time: number;
}

export async function fetchOpenInterest(marketType: 'USDT-M' | 'COIN-M', symbol: string): Promise<OpenInterestRow> {
  const raw = await fetchJson<{ openInterest: string; time: number }>(
    REST_BASES[marketType],
    `/openInterest?symbol=${encodeURIComponent(symbol)}`,
  );
  return { symbol, openInterest: Number(raw.openInterest) || 0, time: raw.time };
}

export interface OiHistoryPoint {
  time: number;
  openInterest: number;
  price: number;
}

export async function fetchOpenInterestHistory(
  marketType: 'USDT-M' | 'COIN-M',
  symbol: string,
  period = '5m',
  limit = 30,
): Promise<OiHistoryPoint[]> {
  const raw = await fetchJson<Record<string, unknown>[]>(
    REST_BASES[marketType],
    `/futures/data/openInterestHist?symbol=${encodeURIComponent(symbol)}&period=${period}&limit=${limit}`,
  );
  return raw.map((r) => ({
    time: Number(r.timestamp ?? 0),
    openInterest: Number(r.sumOpenInterest ?? 0),
    price: Number(r.sumOpenInterestValue ?? 0),
  }));
}

export async function fetchFundingHistory(symbol: string, limit = 10): Promise<{ time: number; rate: number }[]> {
  const raw = await fetchJson<Record<string, unknown>[]>(
    REST_BASES['USDT-M'],
    `/fundingRate?symbol=${encodeURIComponent(symbol)}&limit=${limit}`,
  );
  return raw.map((r) => ({ time: Number(r.fundingTime ?? 0), rate: Number(r.fundingRate ?? 0) }));
}
