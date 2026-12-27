// Timeframe candle performance endpoint.
// GET /api/timeframe-performance?interval=4h&market=all|spot|usdtm|coinm&perMarket=400
// GET /api/timeframe-performance?interval=4h&symbols=SPOT:BTCUSDT,USDT-M:ETHUSDT
//
// Returns, for each covered instrument, the change % of the CURRENT candle
// of the requested timeframe — e.g. interval=4h → (latest 4h close − latest
// 4h open) / open × 100, live-updating while the candle forms. This is the
// data behind the screener's dynamic "{TF} Change %" column and the
// Top Gainers/Losers ranking. It is intentionally separate from the rolling
// 24h ticker change (`priceChangePercent`), which the UI shows alongside.
//
// Binance has no bulk-klines endpoint, so (a) the generic mode covers the
// most liquid instruments per market (top by USD volume, concurrency-capped
// and cached), and (b) explicit `symbols` mode fetches exact instruments —
// used by the UI for searched/visible rows and watchlists outside that set.
// Symbols without data are simply omitted (UI shows "—"), never fabricated.

import { cached, getKlines, getTickers, jsonError, mapLimit } from '@/lib/server';
import { currentCandleChange } from '@/lib/indicators';
import { TIMEFRAMES } from '@/lib/types';
import type { MarketRecord, MarketType, Timeframe, TimeframeChangePoint } from '@/lib/types';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';
export const maxDuration = 60;

const VALID_MARKETS: MarketType[] = ['SPOT', 'USDT-M', 'COIN-M'];

async function performanceFor(
  record: MarketRecord,
  interval: Timeframe,
): Promise<TimeframeChangePoint | null> {
  // 25 candles: current candle + previous 20 completed (Volume Change % baseline) + buffer
  const klines = await getKlines(record.marketType, record.symbol, interval, 25);
  const perf = currentCandleChange(klines);
  if (!perf) return null;
  return {
    recordId: record.id,
    symbol: record.symbol,
    marketType: record.marketType,
    interval,
    changePercent: perf.changePercent,
    previousChangePercent: perf.previousChangePercent,
    candleOpen: perf.candleOpen,
    candleClose: perf.candleClose,
    candleHigh: perf.candleHigh,
    candleLow: perf.candleLow,
    candleOpenTime: perf.candleOpenTime,
    candleCloseTime: perf.candleCloseTime,
    isForming: perf.isForming,
    volumeChangePercent: perf.volumeChangePercent,
    currentVolume: perf.currentVolume,
    averageVolume: perf.averageVolume,
    volumeMultiplier: perf.volumeMultiplier,
    fetchedAt: Date.now(),
  };
}

async function runGeneric(interval: Timeframe, marketParam: string, perMarket: number) {
  const markets: MarketType[] =
    marketParam === 'spot' ? ['SPOT'] : marketParam === 'usdtm' ? ['USDT-M'] : marketParam === 'coinm' ? ['COIN-M'] : VALID_MARKETS;

  const candidates: MarketRecord[] = [];
  for (const m of markets) {
    const tickers = await getTickers(m);
    // Liquid universe first: USD-equivalent volume is the only cross-quote
    // comparable ranking; non-USD-quoted pairs enter via explicit symbols mode.
    const top = [...tickers]
      .sort((a, b) => (b.volumeUsd ?? 0) - (a.volumeUsd ?? 0))
      .slice(0, perMarket);
    candidates.push(...top);
  }

  const results = await mapLimit(candidates, 16, async (record) => {
    try {
      return await performanceFor(record, interval);
    } catch {
      return null; // never fabricate: failed symbols are omitted
    }
  });
  const data = results.filter((r): r is TimeframeChangePoint => r !== null);
  return { data, requested: candidates.length };
}

async function runSymbols(interval: Timeframe, symbolsParam: string, tickersByMarket: Map<MarketType, MarketRecord[]>) {
  const ids = [...new Set(symbolsParam.split(',').map((s) => s.trim()).filter(Boolean))].slice(0, 200);
  const records: MarketRecord[] = [];
  for (const id of ids) {
    const sep = id.indexOf(':');
    if (sep <= 0) continue;
    const mt = id.slice(0, sep) as MarketType;
    const symbol = id.slice(sep + 1);
    if (!VALID_MARKETS.includes(mt) || !symbol) continue;
    // Build a minimal record from the live ticker when available (validates
    // the symbol exists); otherwise fall back to a bare identity so a valid
    // searched symbol still resolves — klines below are the source of truth.
    const tickers = tickersByMarket.get(mt) ?? [];
    const found = tickers.find((t) => t.symbol === symbol);
    records.push(found ?? ({ id, marketType: mt, symbol } as MarketRecord));
  }
  const results = await mapLimit(records, 16, async (record) => {
    try {
      return await performanceFor(record, interval);
    } catch {
      return null;
    }
  });
  const data = results.filter((r): r is TimeframeChangePoint => r !== null);
  return { data, requested: records.length };
}

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const interval = (searchParams.get('interval') ?? '15m') as Timeframe;
  if (!TIMEFRAMES.includes(interval)) return jsonError('invalid interval', 400);
  const marketParam = searchParams.get('market') ?? 'all';
  if (!['all', 'spot', 'usdtm', 'coinm'].includes(marketParam)) return jsonError('invalid market', 400);
  const perMarket = Math.min(500, Math.max(20, Number(searchParams.get('perMarket') ?? 400) || 400));
  const symbols = searchParams.get('symbols');

  try {
    if (symbols) {
      const tickersByMarket = new Map<MarketType, MarketRecord[]>();
      await Promise.all(
        VALID_MARKETS.map(async (m) => {
          try {
            tickersByMarket.set(m, await getTickers(m));
          } catch {
            tickersByMarket.set(m, []);
          }
        }),
      );
      const { data, requested } = await runSymbols(interval, symbols, tickersByMarket);
      return Response.json({
        interval,
        mode: 'symbols',
        fetchedAt: Date.now(),
        requested,
        covered: data.length,
        data,
      });
    }

    const key = `tf-performance:${interval}:${marketParam}:${perMarket}`;
    const { data, requested } = await cached(key, 15_000, () => runGeneric(interval, marketParam, perMarket));
    return Response.json({
      interval,
      mode: 'generic',
      market: marketParam,
      perMarket,
      fetchedAt: Date.now(),
      requested,
      covered: data.length,
      data,
    });
  } catch (err) {
    return jsonError(err instanceof Error ? err.message : 'Timeframe performance failed');
  }
}
