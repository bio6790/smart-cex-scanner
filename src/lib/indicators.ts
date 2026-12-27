// ─────────────────────────────────────────────────────────────────────────────
// Technical indicators & detection engines (pure functions, fully tested).
// All calculations use COMPLETED candles only — the last (incomplete) candle
// is excluded from averages/levels unless explicitly stated.
// ─────────────────────────────────────────────────────────────────────────────

import type { Kline } from './types';

export function sma(values: number[], period: number): number[] {
  const out: number[] = new Array(values.length).fill(NaN);
  let sum = 0;
  for (let i = 0; i < values.length; i++) {
    sum += values[i];
    if (i >= period) sum -= values[i - period];
    if (i >= period - 1) out[i] = sum / period;
  }
  return out;
}

export function ema(values: number[], period: number): number[] {
  const out: number[] = new Array(values.length).fill(NaN);
  if (values.length === 0) return out;
  const k = 2 / (period + 1);
  let prev = values[0];
  for (let i = 0; i < values.length; i++) {
    prev = i === 0 ? values[0] : values[i] * k + prev * (1 - k);
    out[i] = prev;
  }
  return out;
}

/** RSI with Wilder smoothing. Returns array aligned with closes (NaN until enough data). */
export function rsi(closes: number[], period = 14): number[] {
  const out: number[] = new Array(closes.length).fill(NaN);
  if (closes.length <= period) return out;
  let gain = 0;
  let loss = 0;
  for (let i = 1; i <= period; i++) {
    const d = closes[i] - closes[i - 1];
    if (d >= 0) gain += d;
    else loss -= d;
  }
  let avgGain = gain / period;
  let avgLoss = loss / period;
  out[period] = avgLoss === 0 ? 100 : 100 - 100 / (1 + avgGain / avgLoss);
  for (let i = period + 1; i < closes.length; i++) {
    const d = closes[i] - closes[i - 1];
    avgGain = (avgGain * (period - 1) + Math.max(d, 0)) / period;
    avgLoss = (avgLoss * (period - 1) + Math.max(-d, 0)) / period;
    out[i] = avgLoss === 0 ? 100 : 100 - 100 / (1 + avgGain / avgLoss);
  }
  return out;
}

export interface MacdResult {
  macd: number[];
  signal: number[];
  histogram: number[];
}

export function macd(closes: number[], fast = 12, slow = 26, signalPeriod = 9): MacdResult {
  const emaFast = ema(closes, fast);
  const emaSlow = ema(closes, slow);
  const macdLine = closes.map((_, i) => emaFast[i] - emaSlow[i]);
  const signal = ema(macdLine, signalPeriod);
  const histogram = macdLine.map((v, i) => v - signal[i]);
  return { macd: macdLine, signal, histogram };
}

/** ATR with Wilder smoothing. */
export function atr(klines: Kline[], period = 14): number[] {
  const out: number[] = new Array(klines.length).fill(NaN);
  if (klines.length <= period) return out;
  let sum = 0;
  for (let i = 1; i <= period; i++) {
    const k = klines[i];
    const prevClose = klines[i - 1].close;
    sum += Math.max(k.high - k.low, Math.abs(k.high - prevClose), Math.abs(k.low - prevClose));
  }
  let prev = sum / period;
  out[period] = prev;
  for (let i = period + 1; i < klines.length; i++) {
    const k = klines[i];
    const prevClose = klines[i - 1].close;
    const tr = Math.max(k.high - k.low, Math.abs(k.high - prevClose), Math.abs(k.low - prevClose));
    prev = (prev * (period - 1) + tr) / period;
    out[i] = prev;
  }
  return out;
}

export interface BollingerResult {
  middle: number[];
  upper: number[];
  lower: number[];
}

export function bollinger(closes: number[], period = 20, mult = 2): BollingerResult {
  const middle = sma(closes, period);
  const upper: number[] = new Array(closes.length).fill(NaN);
  const lower: number[] = new Array(closes.length).fill(NaN);
  for (let i = period - 1; i < closes.length; i++) {
    const slice = closes.slice(i - period + 1, i + 1);
    const mean = middle[i];
    const variance = slice.reduce((acc, v) => acc + (v - mean) ** 2, 0) / period;
    const sd = Math.sqrt(variance);
    upper[i] = mean + mult * sd;
    lower[i] = mean - mult * sd;
  }
  return { middle, upper, lower };
}

/** Donchian channel over completed candles (excludes the last/incomplete candle). */
export function donchian(klines: Kline[], period = 20): { upper: number; lower: number } | null {
  const completed = klines.slice(0, -1);
  if (completed.length < period) return null;
  const window = completed.slice(-period);
  return {
    upper: Math.max(...window.map((k) => k.high)),
    lower: Math.min(...window.map((k) => k.low)),
  };
}

/** Volume-weighted average price over the given candles. */
export function vwap(klines: Kline[]): number | null {
  if (klines.length === 0) return null;
  let pv = 0;
  let v = 0;
  for (const k of klines) {
    const typical = (k.high + k.low + k.close) / 3;
    pv += typical * k.volume;
    v += k.volume;
  }
  return v === 0 ? null : pv / v;
}

/** Rate of change (%) over `period` candles. */
export function roc(closes: number[], period = 10): number {
  if (closes.length <= period) return NaN;
  const prev = closes[closes.length - 1 - period];
  const last = closes[closes.length - 1];
  return prev === 0 ? NaN : ((last - prev) / prev) * 100;
}

export interface CandleChange {
  /** Latest candle change %: (close − open) / open × 100 (live while forming) */
  changePercent: number;
  /** Previous completed candle change %, if a previous candle is present */
  previousChangePercent: number | null;
  candleOpen: number;
  candleClose: number;
  candleHigh: number;
  candleLow: number;
  candleOpenTime: number;
  candleCloseTime: number;
  isForming: boolean;
  /** ((current volume − avg of previous 20 completed) / avg) × 100; null if <20 completed candles or avg = 0/NaN */
  volumeChangePercent: number | null;
  currentVolume: number;
  averageVolume: number | null;
  volumeMultiplier: number | null;
}

export const VOLUME_CHANGE_LOOKBACK = 20;

/**
 * Timeframe candle performance — the basis of the screener's dynamic
 * "{TF} Change %" column and Top Gainers/Losers ranking.
 *
 * For interval `4h` this uses the latest 4h candle from Binance klines:
 * change = (latestClose − latestOpen) / latestOpen × 100. While the candle
 * is still forming the value moves with price; `isForming` flags that.
 * This is deliberately NOT the rolling 24h ticker change.
 *
 * Volume Change % uses the same latest candle: its (base) volume so far vs
 * the average base volume of the previous 20 COMPLETED candles of the same
 * interval — (current − average) / average × 100. The incomplete candle is
 * never included in the average.
 */
export function currentCandleChange(klines: Kline[], now = Date.now()): CandleChange | null {
  if (klines.length === 0) return null;
  const last = klines[klines.length - 1];
  if (!Number.isFinite(last.open) || last.open <= 0 || !Number.isFinite(last.close)) return null;
  const pct = (c: Kline) => (c.open > 0 ? ((c.close - c.open) / c.open) * 100 : null);
  const prev = klines.length > 1 ? klines[klines.length - 2] : null;
  const completed = klines.slice(0, -1);
  let averageVolume: number | null = null;
  if (completed.length >= VOLUME_CHANGE_LOOKBACK) {
    const window = completed.slice(-VOLUME_CHANGE_LOOKBACK);
    const avg = window.reduce((a, k) => a + k.volume, 0) / VOLUME_CHANGE_LOOKBACK;
    averageVolume = Number.isFinite(avg) && avg > 0 ? avg : null;
  }
  const currentVolume = Number.isFinite(last.volume) ? last.volume : 0;
  return {
    changePercent: ((last.close - last.open) / last.open) * 100,
    previousChangePercent: prev ? pct(prev) : null,
    candleOpen: last.open,
    candleClose: last.close,
    candleHigh: last.high,
    candleLow: last.low,
    candleOpenTime: last.openTime,
    candleCloseTime: last.closeTime,
    isForming: now < last.closeTime,
    volumeChangePercent:
      averageVolume !== null ? ((currentVolume - averageVolume) / averageVolume) * 100 : null,
    currentVolume,
    averageVolume,
    volumeMultiplier: averageVolume !== null ? currentVolume / averageVolume : null,
  };
}

/** ADX (simplified Wilder) — trend strength 0-100. */
export function adx(klines: Kline[], period = 14): number {
  if (klines.length <= period * 2) return NaN;
  let atrSum = 0;
  let pdmSum = 0;
  let mdmSum = 0;
  for (let i = 1; i <= period; i++) {
    const k = klines[i];
    const p = klines[i - 1];
    const tr = Math.max(k.high - k.low, Math.abs(k.high - p.close), Math.abs(k.low - p.close));
    atrSum += tr;
    const up = k.high - p.high;
    const down = p.low - k.low;
    pdmSum += up > down && up > 0 ? up : 0;
    mdmSum += down > up && down > 0 ? down : 0;
  }
  let atrV = atrSum / period;
  let pdm = pdmSum / period;
  let mdm = mdmSum / period;
  let dx = 0;
  for (let i = period + 1; i < klines.length; i++) {
    const k = klines[i];
    const p = klines[i - 1];
    const tr = Math.max(k.high - k.low, Math.abs(k.high - p.close), Math.abs(k.low - p.close));
    const up = k.high - p.high;
    const down = p.low - k.low;
    atrV = (atrV * (period - 1) + tr) / period;
    pdm = (pdm * (period - 1) + (up > down && up > 0 ? up : 0)) / period;
    mdm = (mdm * (period - 1) + (down > up && down > 0 ? down : 0)) / period;
    if (atrV === 0) continue;
    const pdi = (pdm / atrV) * 100;
    const mdi = (mdm / atrV) * 100;
    dx = pdi + mdi === 0 ? 0 : (Math.abs(pdi - mdi) / (pdi + mdi)) * 100;
  }
  return dx;
}

// ── Detection engines ────────────────────────────────────────────────────────

export interface VolumeSpikeResult {
  currentVolume: number;
  averageVolume: number;
  multiplier: number;
  volumeChangePercent: number;
  priceChangePercent: number;
}

/**
 * Volume spike: current (incomplete) candle volume vs average of previous
 * `lookback` COMPLETED candles. Incomplete candles are never averaged in.
 */
export function volumeSpike(klines: Kline[], lookback = 20): VolumeSpikeResult | null {
  if (klines.length < lookback + 1) return null;
  const current = klines[klines.length - 1];
  const completed = klines.slice(klines.length - 1 - lookback, klines.length - 1);
  const avg = completed.reduce((a, k) => a + k.volume, 0) / lookback;
  if (avg <= 0) return null;
  const prevAvg = klines.slice(klines.length - 1 - lookback * 2, klines.length - 1 - lookback);
  const prevAvgVol = prevAvg.length ? prevAvg.reduce((a, k) => a + k.volume, 0) / prevAvg.length : avg;
  return {
    currentVolume: current.volume,
    averageVolume: avg,
    multiplier: current.volume / avg,
    volumeChangePercent: prevAvgVol > 0 ? ((avg - prevAvgVol) / prevAvgVol) * 100 : 0,
    priceChangePercent: current.open !== 0 ? ((current.close - current.open) / current.open) * 100 : 0,
  };
}

export interface BreakoutResult {
  resistance: number;
  breakoutPercent: number;
  confirmed: boolean; // candle-close confirmed vs intrabar
  volumeMultiplier: number;
}

/** Breakout above the highest high of the previous `lookback` completed candles. */
export function breakout(klines: Kline[], lookback = 20): BreakoutResult | null {
  const dc = donchian(klines, lookback);
  if (!dc) return null;
  const current = klines[klines.length - 1];
  const spike = volumeSpike(klines, lookback);
  const resistance = dc.upper;
  const breakoutPercent = resistance > 0 ? ((current.close - resistance) / resistance) * 100 : 0;
  const intrabar = current.high > resistance;
  return {
    resistance,
    breakoutPercent,
    confirmed: current.close > resistance,
    volumeMultiplier: spike ? spike.multiplier : NaN,
  };
}

export interface MomentumSnapshot {
  rsi: number;
  ema9: number;
  ema20: number;
  ema50: number;
  ema200: number;
  macdHistogram: number;
  roc10: number;
  atr: number;
  adx: number;
  trend: 'bullish' | 'bearish' | 'neutral';
  acceleration: 'accelerating' | 'weakening' | 'stable';
}

export function momentum(klines: Kline[]): MomentumSnapshot | null {
  if (klines.length < 30) return null;
  const closes = klines.map((k) => k.close);
  const last = closes.length - 1;
  const r = rsi(closes);
  const e9 = ema(closes, 9);
  const e20 = ema(closes, 20);
  const e50 = ema(closes, 50);
  const e200 = ema(closes, 200);
  const m = macd(closes);
  const a = atr(klines);
  const hist = m.histogram;
  const histNow = hist[last];
  const histPrev = hist[last - 1] ?? histNow;
  const bullishVotes = [e9[last] > e20[last], e20[last] > e50[last], histNow > 0, (r[last] ?? 50) > 50].filter(Boolean).length;
  const bearishVotes = [e9[last] < e20[last], e20[last] < e50[last], histNow < 0, (r[last] ?? 50) < 50].filter(Boolean).length;
  const trend: MomentumSnapshot['trend'] = bullishVotes > bearishVotes ? 'bullish' : bearishVotes > bullishVotes ? 'bearish' : 'neutral';
  const acceleration: MomentumSnapshot['acceleration'] =
    Math.abs(histNow) > Math.abs(histPrev) ? 'accelerating' : Math.abs(histNow) < Math.abs(histPrev) ? 'weakening' : 'stable';
  return {
    rsi: r[last] ?? NaN,
    ema9: e9[last],
    ema20: e20[last],
    ema50: e50[last],
    ema200: e200[last] ?? NaN,
    macdHistogram: histNow,
    roc10: roc(closes, 10),
    atr: a[last] ?? NaN,
    adx: adx(klines),
    trend,
    acceleration,
  };
}

export type OiRegime = 'price_up_oi_up' | 'price_down_oi_up' | 'price_up_oi_down' | 'price_down_oi_down';

export const OI_REGIME_INFO: Record<OiRegime, { label: string; description: string }> = {
  price_up_oi_up: {
    label: 'Price ↑ · OI ↑',
    description: 'New positions opening as price rises — fresh longs/shorts building. Can fuel continuation or a squeeze.',
  },
  price_down_oi_up: {
    label: 'Price ↓ · OI ↑',
    description: 'New positions opening as price falls — aggressive shorts or longs being trapped. Watch for short-covering bounces.',
  },
  price_up_oi_down: {
    label: 'Price ↑ · OI ↓',
    description: 'Price rising while positions close — short covering rally. Momentum may fade without new longs.',
  },
  price_down_oi_down: {
    label: 'Price ↓ · OI ↓',
    description: 'Price falling while positions close — long capitulation / profit taking. Selling pressure easing.',
  },
};

export function oiRegime(priceChangePercent: number, oiChangePercent: number): OiRegime {
  if (priceChangePercent >= 0 && oiChangePercent >= 0) return 'price_up_oi_up';
  if (priceChangePercent < 0 && oiChangePercent >= 0) return 'price_down_oi_up';
  if (priceChangePercent >= 0 && oiChangePercent < 0) return 'price_up_oi_down';
  return 'price_down_oi_down';
}

export interface SmartScore {
  bullish: number;
  bearish: number;
  bullishReasons: string[];
  bearishReasons: string[];
}

export function scoreLabel(score: number): string {
  if (score >= 80) return 'Very strong activity';
  if (score >= 60) return 'Strong activity';
  if (score >= 40) return 'Moderate activity';
  return 'Weak activity';
}

/**
 * Smart signal score 0–100 (analytical ranking, NOT a probability of profit).
 * Weights: volume expansion 25, momentum 25, EMA alignment 20, breakout 15, RSI 15.
 */
export function smartScore(klines: Kline[]): SmartScore {
  const bullishReasons: string[] = [];
  const bearishReasons: string[] = [];
  const spike = volumeSpike(klines, 20);
  const mom = momentum(klines);
  const brk = breakout(klines, 20);
  const closes = klines.map((k) => k.close);
  const last = closes.length - 1;
  const e20 = ema(closes, 20);
  const e50 = ema(closes, 50);
  const r = rsi(closes);

  let bullish = 0;
  let bearish = 0;

  // Volume expansion (25)
  if (spike) {
    if (spike.multiplier >= 3) {
      bullish += 12.5;
      bearish += 12.5;
      bullishReasons.push(`Volume ${spike.multiplier.toFixed(1)}× average (bullish expansion)`);
      bearishReasons.push(`Volume ${spike.multiplier.toFixed(1)}× average (bearish expansion)`);
    } else if (spike.multiplier >= 1.5) {
      bullish += 6;
      bearish += 6;
      bullishReasons.push(`Volume ${spike.multiplier.toFixed(1)}× average`);
      bearishReasons.push(`Volume ${spike.multiplier.toFixed(1)}× average`);
    }
  }

  // Momentum (25)
  if (mom) {
    if (mom.trend === 'bullish') {
      bullish += 25;
      bullishReasons.push(`Momentum trend bullish (RSI ${mom.rsi.toFixed(0)}, MACD hist ${mom.macdHistogram >= 0 ? '+' : ''}${mom.macdHistogram.toFixed(2)})`);
    } else if (mom.trend === 'bearish') {
      bearish += 25;
      bearishReasons.push(`Momentum trend bearish (RSI ${mom.rsi.toFixed(0)}, MACD hist ${mom.macdHistogram.toFixed(2)})`);
    }
    if (mom.acceleration === 'accelerating') {
      bullishReasons.push('Momentum accelerating');
      bearishReasons.push('Momentum accelerating');
    }
  }

  // EMA alignment (20)
  if (closes.length > 50) {
    if (e20[last] > e50[last]) {
      bullish += 20;
      bullishReasons.push('Price above EMA50, EMA20 > EMA50 (uptrend structure)');
    } else if (e20[last] < e50[last]) {
      bearish += 20;
      bearishReasons.push('Price below EMA50, EMA20 < EMA50 (downtrend structure)');
    }
  }

  // Breakout (15)
  if (brk && brk.confirmed) {
    bullish += 15;
    bullishReasons.push(`Candle-close breakout above ${brk.resistance.toFixed(4)} resistance`);
  }

  // RSI (15)
  const rsiNow = r[last];
  if (!Number.isNaN(rsiNow)) {
    if (rsiNow >= 55 && rsiNow <= 75) {
      bullish += 15;
      bullishReasons.push(`RSI ${rsiNow.toFixed(0)} — bullish momentum zone`);
    } else if (rsiNow <= 45 && rsiNow >= 25) {
      bearish += 15;
      bearishReasons.push(`RSI ${rsiNow.toFixed(0)} — bearish momentum zone`);
    } else if (rsiNow > 75) {
      bullishReasons.push(`RSI ${rsiNow.toFixed(0)} — overbought, momentum extended`);
    } else if (rsiNow < 25) {
      bearishReasons.push(`RSI ${rsiNow.toFixed(0)} — oversold, momentum extended`);
    }
  }

  return {
    bullish: Math.round(Math.min(100, bullish)),
    bearish: Math.round(Math.min(100, bearish)),
    bullishReasons,
    bearishReasons,
  };
}

/** Early pump / early dump rule evaluation with explicit reasons. */
export function earlySignals(klines: Kline[]): { pump: { triggered: boolean; reasons: string[]; strength: number }; dump: { triggered: boolean; reasons: string[]; strength: number } } {
  const spike = volumeSpike(klines, 20);
  const mom = momentum(klines);
  const brk = breakout(klines, 20);
  const closes = klines.map((k) => k.close);
  const r = rsi(closes);
  const last = closes.length - 1;
  const rsiNow = r[last] ?? NaN;

  const pumpReasons: string[] = [];
  const dumpReasons: string[] = [];
  let pumpStrength = 0;
  let dumpStrength = 0;

  if (spike && spike.multiplier >= 1.5) {
    pumpStrength += 20;
    dumpStrength += 20;
    pumpReasons.push(`Volume ${spike.multiplier.toFixed(1)}× the 20-candle average`);
    dumpReasons.push(`Volume ${spike.multiplier.toFixed(1)}× the 20-candle average`);
  }
  if (mom) {
    if (mom.trend === 'bullish' && mom.acceleration === 'accelerating') {
      pumpStrength += 30;
      pumpReasons.push(`Bullish momentum accelerating (ROC ${mom.roc10.toFixed(2)}%)`);
    }
    if (mom.trend === 'bearish' && mom.acceleration === 'accelerating') {
      dumpStrength += 30;
      dumpReasons.push(`Bearish momentum accelerating (ROC ${mom.roc10.toFixed(2)}%)`);
    }
    if (!Number.isNaN(rsiNow) && rsiNow >= 55 && rsiNow <= 70) {
      pumpStrength += 20;
      pumpReasons.push(`RSI rising into ${rsiNow.toFixed(0)} — early bullish zone`);
    }
    if (!Number.isNaN(rsiNow) && rsiNow <= 45 && rsiNow >= 30) {
      dumpStrength += 20;
      dumpReasons.push(`RSI falling into ${rsiNow.toFixed(0)} — early bearish zone`);
    }
  }
  if (brk && brk.confirmed) {
    pumpStrength += 30;
    pumpReasons.push(`Breakout above ${brk.resistance.toFixed(4)} confirmed on candle close`);
  }
  const dc = donchian(klines, 20);
  if (dc && klines.length) {
    const cur = klines[klines.length - 1];
    if (cur.close < dc.lower) {
      dumpStrength += 30;
      dumpReasons.push(`Breakdown below ${dc.lower.toFixed(4)} support on candle close`);
    }
  }

  return {
    pump: { triggered: pumpStrength >= 50, reasons: pumpReasons, strength: Math.min(100, pumpStrength) },
    dump: { triggered: dumpStrength >= 50, reasons: dumpReasons, strength: Math.min(100, dumpStrength) },
  };
}
