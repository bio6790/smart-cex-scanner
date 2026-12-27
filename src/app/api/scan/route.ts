// Detection engine endpoint.
// GET /api/scan?kind=volume-spike|breakout|momentum|early-pump|early-dump|smart
//             &interval=15m&lookback=20&minMultiplier=2&minQuoteVolumeUsd=1000000
//             &topN=30&market=usdtm|spot|coinm|all
//
// Pipeline: 24h tickers → top-N by USD volume → klines (concurrency-capped,
// cached) → pure indicator math → ranked detections with explicit reasons.
// Incomplete candles are excluded from averages/levels inside the engines.

import { cached, getKlines, getTickers, jsonError, mapLimit, parseMarket } from '@/lib/server';
import { breakout, currentCandleChange, earlySignals, momentum, smartScore, volumeSpike } from '@/lib/indicators';
import { TIMEFRAMES } from '@/lib/types';
import type { MarketRecord, MarketType, Timeframe } from '@/lib/types';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';
export const maxDuration = 60;

export type ScanKind = 'volume-spike' | 'breakout' | 'momentum' | 'early-pump' | 'early-dump' | 'smart';

export interface ScanRow {
  recordId: string;
  symbol: string;
  marketType: MarketType;
  price: number;
  priceChangePercent: number;
  /** Current candle change % for the scanned timeframe (close vs candle open). */
  timeframeChangePercent: number | null;
  volumeUsd: number | null;
  timeframe: Timeframe;
  detectedAt: number;
  reasons: string[];
  metrics: Record<string, number | string | boolean | null>;
}

async function runScan(kind: ScanKind, interval: Timeframe, lookback: number, minMultiplier: number, minQuoteVolumeUsd: number, topN: number, marketParam: string): Promise<ScanRow[]> {
  const markets: MarketType[] =
    marketParam === 'spot' ? ['SPOT'] : marketParam === 'usdtm' ? ['USDT-M'] : marketParam === 'coinm' ? ['COIN-M'] : ['SPOT', 'USDT-M', 'COIN-M'];

  const allTickers = (await Promise.all(markets.map((m) => getTickers(m)))).flat();
  const candidates = allTickers
    .filter((r) => (r.volumeUsd ?? 0) >= minQuoteVolumeUsd)
    .sort((a, b) => (b.volumeUsd ?? 0) - (a.volumeUsd ?? 0))
    .slice(0, topN);

  const rows: ScanRow[] = [];
  await mapLimit(candidates, 8, async (record: MarketRecord) => {
    try {
      const klines = await getKlines(record.marketType, record.symbol, interval, Math.max(120, lookback * 3));
      if (klines.length < lookback + 2) return;
      const detectedAt = Date.now();
      const tfPerf = currentCandleChange(klines, detectedAt);
      const base = {
        recordId: record.id,
        symbol: record.symbol,
        marketType: record.marketType,
        price: record.price,
        priceChangePercent: record.priceChangePercent,
        timeframeChangePercent: tfPerf ? tfPerf.changePercent : null,
        volumeUsd: record.volumeUsd,
        timeframe: interval,
        detectedAt,
      };

      if (kind === 'volume-spike') {
        const spike = volumeSpike(klines, lookback);
        if (spike && spike.multiplier >= minMultiplier) {
          rows.push({
            ...base,
            reasons: [
              `Current candle volume ${spike.multiplier.toFixed(2)}× the average of the previous ${lookback} completed candles`,
              `Volume change vs prior window: ${spike.volumeChangePercent.toFixed(1)}%`,
            ],
            metrics: {
              currentVolume: spike.currentVolume,
              averageVolume: spike.averageVolume,
              multiplier: spike.multiplier,
              volumeChangePercent: spike.volumeChangePercent,
              candlePriceChangePercent: spike.priceChangePercent,
            },
          });
        }
      } else if (kind === 'breakout') {
        const brk = breakout(klines, lookback);
        if (brk && brk.breakoutPercent > 0) {
          rows.push({
            ...base,
            reasons: [
              brk.confirmed
                ? `Candle-close confirmed breakout above ${brk.resistance.toFixed(6)} resistance`
                : `Intrabar breakout above ${brk.resistance.toFixed(6)} resistance (not yet close-confirmed)`,
              `Breakout distance: ${brk.breakoutPercent.toFixed(2)}%`,
            ],
            metrics: {
              resistance: brk.resistance,
              breakoutPercent: brk.breakoutPercent,
              confirmed: brk.confirmed,
              volumeMultiplier: brk.volumeMultiplier,
            },
          });
        }
      } else if (kind === 'momentum') {
        const mom = momentum(klines);
        if (mom) {
          rows.push({
            ...base,
            reasons: [
              `Trend: ${mom.trend} · Momentum ${mom.acceleration}`,
              `RSI ${mom.rsi.toFixed(1)} · ADX ${mom.adx.toFixed(1)} · ROC(10) ${mom.roc10.toFixed(2)}%`,
            ],
            metrics: {
              rsi: mom.rsi,
              ema9: mom.ema9,
              ema20: mom.ema20,
              ema50: mom.ema50,
              ema200: mom.ema200,
              macdHistogram: mom.macdHistogram,
              roc10: mom.roc10,
              atr: mom.atr,
              adx: mom.adx,
              trend: mom.trend,
              acceleration: mom.acceleration,
            },
          });
        }
      } else if (kind === 'early-pump' || kind === 'early-dump') {
        const sig = earlySignals(klines);
        const s = kind === 'early-pump' ? sig.pump : sig.dump;
        if (s.triggered) {
          rows.push({
            ...base,
            reasons: s.reasons,
            metrics: { strength: s.strength, label: kind === 'early-pump' ? 'Potential early bullish activity' : 'Potential early bearish activity' },
          });
        }
      } else if (kind === 'smart') {
        const score = smartScore(klines);
        const best = Math.max(score.bullish, score.bearish);
        if (best >= 40) {
          const bullish = score.bullish >= score.bearish;
          rows.push({
            ...base,
            reasons: bullish ? score.bullishReasons : score.bearishReasons,
            metrics: { bullishScore: score.bullish, bearishScore: score.bearish, direction: bullish ? 'bullish' : 'bearish' },
          });
        }
      }
    } catch {
      // skip symbols whose klines fail — never fabricate a detection
    }
  });

  const rank = (r: ScanRow) => {
    const m = r.metrics;
    if (kind === 'volume-spike') return Number(m.multiplier ?? 0);
    if (kind === 'breakout') return Number(m.breakoutPercent ?? 0);
    if (kind === 'momentum') return Math.abs(Number(m.roc10 ?? 0));
    if (kind === 'early-pump' || kind === 'early-dump') return Number(m.strength ?? 0);
    return Math.max(Number(m.bullishScore ?? 0), Number(m.bearishScore ?? 0));
  };
  return rows.sort((a, b) => rank(b) - rank(a));
}

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const kind = (searchParams.get('kind') ?? 'volume-spike') as ScanKind;
  const validKinds: ScanKind[] = ['volume-spike', 'breakout', 'momentum', 'early-pump', 'early-dump', 'smart'];
  const interval = (searchParams.get('interval') ?? '15m') as Timeframe;
  if (!validKinds.includes(kind)) return jsonError('invalid kind', 400);
  if (!TIMEFRAMES.includes(interval)) return jsonError('invalid interval', 400);
  const lookback = Math.min(100, Math.max(5, Number(searchParams.get('lookback') ?? 20) || 20));
  const minMultiplier = Math.max(1, Number(searchParams.get('minMultiplier') ?? 2) || 2);
  const minQuoteVolumeUsd = Math.max(0, Number(searchParams.get('minQuoteVolumeUsd') ?? 1_000_000) || 0);
  const topN = Math.min(60, Math.max(5, Number(searchParams.get('topN') ?? 30) || 30));
  const marketParam = searchParams.get('market') ?? 'all';
  if (!['all', 'spot', 'usdtm', 'coinm'].includes(marketParam)) return jsonError('invalid market', 400);

  const key = `scan:${kind}:${interval}:${lookback}:${minMultiplier}:${minQuoteVolumeUsd}:${topN}:${marketParam}`;
  try {
    const data = await cached(key, 30_000, () => runScan(kind, interval, lookback, minMultiplier, minQuoteVolumeUsd, topN, marketParam));
    return Response.json({ kind, interval, lookback, scannedAt: Date.now(), count: data.length, data });
  } catch (err) {
    return jsonError(err instanceof Error ? err.message : 'Scan failed');
  }
}
