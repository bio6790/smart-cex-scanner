// Server-side helpers: short-lived in-memory cache + Binance REST proxy.
// Keeps the browser off Binance rate limits and gives us one place to
// enforce timeouts and error shapes.

import { fetchTickers, fetchKlines, fetchFunding, fetchOpenInterest, fetchOpenInterestHistory } from './binance';
import type { FundingRow, OpenInterestRow, OiHistoryPoint } from './binance';
import type { Kline, MarketRecord, MarketType, Timeframe } from './types';

const cache = new Map<string, { at: number; data: unknown }>();

export function cached<T>(key: string, ttlMs: number, loader: () => Promise<T>): Promise<T> {
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < ttlMs) return Promise.resolve(hit.data as T);
  return loader().then((data) => {
    cache.set(key, { at: Date.now(), data });
    return data;
  });
}

export function parseMarket(v: string | null): MarketType | null {
  if (v === 'spot') return 'SPOT';
  if (v === 'usdtm') return 'USDT-M';
  if (v === 'coinm') return 'COIN-M';
  return null;
}

export function getTickers(market: MarketType): Promise<MarketRecord[]> {
  return cached(`tickers:${market}`, 5_000, () => fetchTickers(market));
}

export function getKlines(market: MarketType, symbol: string, interval: Timeframe, limit: number): Promise<Kline[]> {
  return cached(`klines:${market}:${symbol}:${interval}:${limit}`, 10_000, () => fetchKlines(market, symbol, interval, limit));
}

export function getFunding(market: 'USDT-M' | 'COIN-M'): Promise<FundingRow[]> {
  return cached(`funding:${market}`, 15_000, () => fetchFunding(market));
}

export function getOpenInterest(market: 'USDT-M' | 'COIN-M', symbol: string): Promise<OpenInterestRow> {
  return cached(`oi:${market}:${symbol}`, 10_000, () => fetchOpenInterest(market, symbol));
}

export function getOpenInterestHistory(market: 'USDT-M' | 'COIN-M', symbol: string, period = '5m', limit = 30): Promise<OiHistoryPoint[]> {
  return cached(`oih:${market}:${symbol}:${period}:${limit}`, 30_000, () => fetchOpenInterestHistory(market, symbol, period, limit));
}

/** Run async tasks with a concurrency cap (respects Binance weight limits). */
export async function mapLimit<T, R>(items: T[], limit: number, fn: (item: T) => Promise<R>): Promise<R[]> {
  const results: R[] = new Array(items.length);
  let index = 0;
  async function worker() {
    while (index < items.length) {
      const i = index++;
      results[i] = await fn(items[i]);
    }
  }
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, () => worker()));
  return results;
}

export function jsonError(message: string, status = 502) {
  return Response.json({ error: message }, { status });
}
