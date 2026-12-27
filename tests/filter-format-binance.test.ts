import { describe, expect, it } from 'vitest';
import { applyFilters, sortRecords, countActiveFilters } from '../src/lib/filter';
import { fmtPrice, fmtUsd, fmtFunding, toCsv } from '../src/lib/format';
import { normalizeTicker, normalizeMiniTicker, splitSymbol } from '../src/lib/binance';
import { DEFAULT_FILTERS } from '../src/lib/types';
import type { MarketRecord } from '../src/lib/types';

function rec(partial: Partial<MarketRecord>): MarketRecord {
  return {
    id: 'SPOT:BTCUSDT', exchange: 'Binance', marketType: 'SPOT', symbol: 'BTCUSDT',
    baseAsset: 'BTC', quoteAsset: 'USDT', price: 65000, priceChange: 100, priceChangePercent: 0.15,
    openPrice: 64900, high24h: 66000, low24h: 64000, volume: 10, quoteVolume: 650000,
    volumeUsd: 650000, volumeChangePercent: null, fundingRate: null, markPrice: null,
    openInterest: null, updatedAt: 1700000000000, ...partial,
  };
}

describe('filter engine', () => {
  const rows = [
    rec({}),
    rec({ id: 'USDT-M:ETHUSDT', marketType: 'USDT-M', symbol: 'ETHUSDT', baseAsset: 'ETH', price: 3500, priceChangePercent: -2.5, volumeUsd: 9_000_000, quoteVolume: 9_000_000 }),
    rec({ id: 'COIN-M:BTCUSD_PERP', marketType: 'COIN-M', symbol: 'BTCUSD_PERP', baseAsset: 'BTC', quoteAsset: 'USD', price: 65000, priceChangePercent: 5, volumeUsd: 2_000_000 }),
  ];

  it('market mode SPOT keeps only spot', () => {
    const out = applyFilters(rows, { ...DEFAULT_FILTERS, marketMode: 'SPOT' });
    expect(out).toHaveLength(1);
    expect(out[0].marketType).toBe('SPOT');
  });

  it('market mode FUTURES excludes spot but keeps both futures types', () => {
    const out = applyFilters(rows, { ...DEFAULT_FILTERS, marketMode: 'FUTURES' });
    expect(out.map((r) => r.marketType).sort()).toEqual(['COIN-M', 'USDT-M']);
  });

  it('price and change ranges combine with AND', () => {
    const out = applyFilters(rows, { ...DEFAULT_FILTERS, minPrice: '1000', minChange: '0' });
    expect(out.every((r) => r.priceChangePercent >= 0)).toBe(true);
  });

  it('search matches base asset', () => {
    const out = applyFilters(rows, { ...DEFAULT_FILTERS, search: 'ETH' });
    expect(out).toHaveLength(1);
  });

  it('sorts descending by change and counts active filters', () => {
    const out = sortRecords(rows, 'priceChangePercent', 'desc');
    expect(out[0].priceChangePercent).toBe(5);
    expect(countActiveFilters(DEFAULT_FILTERS)).toBe(0);
    expect(countActiveFilters({ ...DEFAULT_FILTERS, search: 'BTC' })).toBe(1);
  });
});

describe('formatting', () => {
  it('formats prices with adaptive precision', () => {
    expect(fmtPrice(65000)).toContain('65,000');
    expect(fmtPrice(0.00001234)).toBe('0.00001234');
  });
  it('formats USD compact and funding as percent', () => {
    expect(fmtUsd(1_500_000)).toBe('$1.50M');
    expect(fmtFunding(0.0001)).toContain('+0.0100%');
  });
  it('csv escapes commas and quotes', () => {
    const csv = toCsv([{ a: 'x,y', b: 'he said "hi"' }], ['a', 'b']);
    expect(csv).toContain('"x,y"');
    expect(csv).toContain('"he said ""hi"""');
  });
});

describe('binance normalization', () => {
  it('splits symbols including COIN-M perpetuals', () => {
    expect(splitSymbol('BTCUSDT', 'SPOT')).toEqual({ base: 'BTC', quote: 'USDT' });
    expect(splitSymbol('ETHUSD_PERP', 'COIN-M')).toEqual({ base: 'ETH', quote: 'USD' });
  });

  it('normalizes a spot 24h ticker and derives USD volume only for USD quotes', () => {
    const r = normalizeTicker(
      { symbol: 'SOLUSDT', lastPrice: '150', priceChange: '5', priceChangePercent: '3.4', openPrice: '145', highPrice: '155', lowPrice: '144', volume: '1000', quoteVolume: '150000', closeTime: 123 },
      'SPOT',
    );
    expect(r.id).toBe('SPOT:SOLUSDT');
    expect(r.volumeUsd).toBe(150000);
    const btc = normalizeTicker(
      { symbol: 'ETHBTC', lastPrice: '0.05', priceChange: '0', priceChangePercent: '0', openPrice: '0.05', highPrice: '0.05', lowPrice: '0.05', volume: '10', quoteVolume: '0.5', closeTime: 123 },
      'SPOT',
    );
    expect(btc.volumeUsd).toBeNull(); // BTC-quoted volume is not USD — never mislabeled
  });

  it('normalizes a miniTicker WS event and rejects empty events', () => {
    const u = normalizeMiniTicker({ s: 'BTCUSDT', c: '65000.5', o: '64000', h: '66000', l: '63500', v: '12', q: '780000', P: '1.56', E: 999 }, 'USDT-M');
    expect(u?.price).toBe(65000.5);
    expect(u?.priceChangePercent).toBe(1.56);
    expect(normalizeMiniTicker({}, 'SPOT')).toBeNull();
  });
});
