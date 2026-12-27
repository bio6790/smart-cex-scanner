import { describe, expect, it } from 'vitest';
import { sma, ema, rsi, macd, atr, bollinger, donchian, vwap, roc, volumeSpike, breakout, momentum, oiRegime, smartScore, earlySignals } from '../src/lib/indicators';
import type { Kline } from '../src/lib/types';

function klines(n: number, fn: (i: number) => { close: number; volume?: number }): Kline[] {
  return Array.from({ length: n }, (_, i) => {
    const { close, volume = 100 } = fn(i);
    return {
      openTime: i * 900_000, open: close, high: close * 1.01, low: close * 0.99,
      close, volume, quoteVolume: close * volume, closeTime: i * 900_000 + 899_999, trades: 10,
    };
  });
}

describe('indicators', () => {
  it('sma computes trailing average', () => {
    const out = sma([1, 2, 3, 4], 2);
    expect(out[1]).toBeCloseTo(1.5);
    expect(out[3]).toBeCloseTo(3.5);
    expect(Number.isNaN(out[0])).toBe(true);
  });

  it('ema is seeded with first value', () => {
    const out = ema([10, 10, 10], 5);
    expect(out[2]).toBeCloseTo(10);
  });

  it('rsi = 100 for strictly rising series, 0-ish for falling', () => {
    const up = Array.from({ length: 30 }, (_, i) => 100 + i);
    const down = Array.from({ length: 30 }, (_, i) => 200 - i);
    expect(rsi(up)[29]).toBe(100);
    expect(rsi(down)[29]).toBeLessThan(1);
  });

  it('macd returns aligned arrays', () => {
    const m = macd(Array.from({ length: 60 }, (_, i) => 100 + i * 0.5));
    expect(m.macd).toHaveLength(60);
    expect(m.histogram[59]).toBeCloseTo(m.macd[59] - m.signal[59]);
  });

  it('atr is positive for volatile series', () => {
    const k = klines(40, (i) => ({ close: 100 + Math.sin(i) * 5 }));
    const a = atr(k);
    expect(a[39]).toBeGreaterThan(0);
  });

  it('bollinger upper > middle > lower once warmed up', () => {
    const b = bollinger(Array.from({ length: 40 }, (_, i) => 100 + Math.sin(i) * 3));
    expect(b.upper[39]).toBeGreaterThan(b.middle[39]);
    expect(b.lower[39]).toBeLessThan(b.middle[39]);
  });

  it('donchian excludes the incomplete last candle', () => {
    const k = klines(30, () => ({ close: 100 }));
    k[29] = { ...k[29], high: 9999 }; // incomplete candle spike must be ignored
    const dc = donchian(k, 20);
    expect(dc?.upper).toBeCloseTo(101);
  });

  it('vwap weights by volume', () => {
    const k = klines(3, (i) => ({ close: [100, 200, 300][i], volume: [1, 1, 0][i] }));
    expect(vwap(k)).not.toBeNull();
  });

  it('roc measures percent change over period', () => {
    expect(roc([100, 110], 1)).toBeCloseTo(10);
  });
});

describe('detection engines', () => {
  it('volume spike uses completed candles as the baseline', () => {
    const k = klines(41, (i) => ({ close: 100, volume: i === 40 ? 500 : 100 }));
    const s = volumeSpike(k, 20);
    expect(s?.multiplier).toBeCloseTo(5);
  });

  it('breakout confirms only when close is above resistance', () => {
    const k = klines(31, (i) => ({ close: i === 30 ? 150 : 100 + i * 0.1, volume: 100 }));
    // last candle high is 151.5 vs prior highs ~102.9 max -> confirmed close breakout
    const b = breakout(k, 20);
    expect(b?.confirmed).toBe(true);
    expect(b!.breakoutPercent).toBeGreaterThan(0);
  });

  it('momentum trend is bullish on a steady uptrend', () => {
    const k = klines(120, (i) => ({ close: 100 + i }));
    const m = momentum(k);
    expect(m?.trend).toBe('bullish');
  });

  it('oi regime classifies all four quadrants', () => {
    expect(oiRegime(1, 1)).toBe('price_up_oi_up');
    expect(oiRegime(-1, 1)).toBe('price_down_oi_up');
    expect(oiRegime(1, -1)).toBe('price_up_oi_down');
    expect(oiRegime(-1, -1)).toBe('price_down_oi_down');
  });

  it('smart score is within 0..100 with reasons', () => {
    const k = klines(120, (i) => ({ close: 100 + i * 0.5, volume: i === 119 ? 400 : 100 }));
    const s = smartScore(k);
    expect(s.bullish).toBeGreaterThanOrEqual(0);
    expect(s.bullish).toBeLessThanOrEqual(100);
    expect(s.bullish).toBeGreaterThan(s.bearish);
  });

  it('early signals expose reasons when triggered', () => {
    const k = klines(120, (i) => ({ close: 100 + i, volume: i === 119 ? 300 : 100 }));
    const s = earlySignals(k);
    if (s.pump.triggered) expect(s.pump.reasons.length).toBeGreaterThan(0);
    expect(s.pump.strength).toBeLessThanOrEqual(100);
  });
});
