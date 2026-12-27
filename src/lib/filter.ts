// Screener filter engine — pure functions over MarketRecord lists.

import type { MarketRecord, ScreenerFilters, SortKey } from './types';

const num = (s: string): number | null => {
  const t = s.trim();
  if (!t) return null;
  const n = Number(t);
  return Number.isFinite(n) ? n : null;
};

export function applyFilters(records: MarketRecord[], f: ScreenerFilters): MarketRecord[] {
  const minPrice = num(f.minPrice);
  const maxPrice = num(f.maxPrice);
  const minChange = num(f.minChange);
  const maxChange = num(f.maxChange);
  const minVol = num(f.minVolumeUsd);
  const maxVol = num(f.maxVolumeUsd);
  const minFund = num(f.minFunding);
  const maxFund = num(f.maxFunding);
  const minOi = num(f.minOpenInterest);
  const maxOi = num(f.maxOpenInterest);
  const q = f.search.trim().toUpperCase();

  return records.filter((r) => {
    if (f.marketMode === 'SPOT' && r.marketType !== 'SPOT') return false;
    if (f.marketMode === 'FUTURES' && r.marketType === 'SPOT') return false;
    if (!f.marketTypes.includes(r.marketType)) return false;
    if (f.quoteAssets.length > 0 && !f.quoteAssets.includes(r.quoteAsset)) return false;
    if (q && !r.symbol.includes(q) && !r.baseAsset.includes(q)) return false;
    if (minPrice !== null && r.price < minPrice) return false;
    if (maxPrice !== null && r.price > maxPrice) return false;
    if (minChange !== null && r.priceChangePercent < minChange) return false;
    if (maxChange !== null && r.priceChangePercent > maxChange) return false;
    if (f.onlyPositive && r.priceChangePercent <= 0) return false;
    if (f.onlyNegative && r.priceChangePercent >= 0) return false;
    if (minVol !== null && (r.volumeUsd === null || r.volumeUsd < minVol)) return false;
    if (maxVol !== null && (r.volumeUsd === null || r.volumeUsd > maxVol)) return false;
    if (minFund !== null && (r.fundingRate === null || r.fundingRate * 100 < minFund)) return false;
    if (maxFund !== null && (r.fundingRate === null || r.fundingRate * 100 > maxFund)) return false;
    if (minOi !== null && (r.openInterest === null || r.openInterest < minOi)) return false;
    if (maxOi !== null && (r.openInterest === null || r.openInterest > maxOi)) return false;
    return true;
  });
}

export function sortRecords(records: MarketRecord[], key: SortKey, dir: 'asc' | 'desc'): MarketRecord[] {
  const factor = dir === 'asc' ? 1 : -1;
  const value = (r: MarketRecord): number | string => {
    switch (key) {
      case 'symbol':
        return r.symbol;
      case 'price':
        return r.price;
      case 'priceChangePercent':
        return r.priceChangePercent;
      case 'quoteVolume':
        return r.quoteVolume;
      case 'volumeUsd':
        return r.volumeUsd ?? -1;
      case 'high24h':
        return r.high24h;
      case 'low24h':
        return r.low24h;
      case 'fundingRate':
        return r.fundingRate ?? -Infinity;
      case 'openInterest':
        return r.openInterest ?? -1;
      case 'updatedAt':
        return r.updatedAt;
    }
  };
  return [...records].sort((a, b) => {
    const va = value(a);
    const vb = value(b);
    if (typeof va === 'string' && typeof vb === 'string') return va.localeCompare(vb) * factor;
    return ((va as number) - (vb as number)) * factor;
  });
}

export function countActiveFilters(f: ScreenerFilters): number {
  let n = 0;
  if (f.marketMode !== 'ALL') n++;
  if (f.marketTypes.length < 3) n++;
  if (f.quoteAssets.length > 0) n++;
  if (f.search.trim()) n++;
  [f.minPrice, f.maxPrice, f.minChange, f.maxChange, f.minVolumeUsd, f.maxVolumeUsd, f.minFunding, f.maxFunding, f.minOpenInterest, f.maxOpenInterest].forEach(
    (v) => {
      if (v.trim()) n++;
    },
  );
  if (f.onlyPositive) n++;
  if (f.onlyNegative) n++;
  return n;
}
