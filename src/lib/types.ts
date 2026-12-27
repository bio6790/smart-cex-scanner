// ─────────────────────────────────────────────────────────────────────────────
// SMART CEX SCANNER — Unified market data model
// Every record identifies exchange, market type and units. Spot, USDⓈ-M and
// COIN-M metrics are NEVER merged without their market type.
// ─────────────────────────────────────────────────────────────────────────────

export type MarketType = 'SPOT' | 'USDT-M' | 'COIN-M';
export type ConnectionState = 'LIVE' | 'DELAYED' | 'DISCONNECTED' | 'RECONNECTING' | 'CONNECTING';

export interface MarketRecord {
  /** `${marketType}:${symbol}` — unique instrument key */
  id: string;
  exchange: 'Binance';
  marketType: MarketType;
  symbol: string;
  baseAsset: string;
  quoteAsset: string;
  price: number;
  priceChange: number;
  priceChangePercent: number;
  openPrice: number;
  high24h: number;
  low24h: number;
  /** Base-asset volume (e.g. BTC) over rolling 24h */
  volume: number;
  /** Quote-asset volume over rolling 24h. For USDT/USDC pairs this is USD-equivalent. */
  quoteVolume: number;
  /** USD-equivalent 24h quote volume when reliably derivable, else null */
  volumeUsd: number | null;
  /**
   * Volume Change % for the CURRENT candle of the selected timeframe:
   * ((current candle volume − average volume of previous 20 completed candles)
   * / average) × 100. Populated by /api/timeframe-performance (enriched in the
   * UI only when the points belong to the selected timeframe); null otherwise.
   * Example at 4h: volume so far in the forming 4h candle vs the average of
   * the previous twenty completed 4h candles. +200% = 3× the average volume.
   */
  volumeChangePercent: number | null;
  /**
   * Change % of the CURRENT candle for the selected timeframe
   * (e.g. for `4h`: latest 4h candle close vs its open). Populated by
   * /api/timeframe-performance — kept strictly separate from the rolling
   * 24h `priceChangePercent` above, never overwritten by it.
   */
  timeframeChangePercent?: number | null;
  timeframeChangeInterval?: Timeframe | null;
  fundingRate: number | null;
  markPrice: number | null;
  openInterest: number | null;
  /** Unix ms — last exchange event time */
  updatedAt: number;
}

export interface Kline {
  openTime: number;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number; // base asset
  quoteVolume: number;
  closeTime: number;
  trades: number;
}

export type Timeframe = '1m' | '3m' | '5m' | '15m' | '30m' | '1h' | '2h' | '4h' | '6h' | '12h' | '1D' | '1W';

export const TIMEFRAMES: Timeframe[] = ['1m', '3m', '5m', '15m', '30m', '1h', '2h', '4h', '6h', '12h', '1D', '1W'];

export interface ScreenerFilters {
  marketMode: 'ALL' | 'SPOT' | 'FUTURES';
  marketTypes: MarketType[];
  quoteAssets: string[];
  search: string;
  minPrice: string;
  maxPrice: string;
  minChange: string;
  maxChange: string;
  minVolumeUsd: string;
  maxVolumeUsd: string;
  minFunding: string;
  maxFunding: string;
  minOpenInterest: string;
  maxOpenInterest: string;
  onlyPositive: boolean;
  onlyNegative: boolean;
}

export const DEFAULT_FILTERS: ScreenerFilters = {
  marketMode: 'ALL',
  marketTypes: ['SPOT', 'USDT-M', 'COIN-M'],
  quoteAssets: [],
  search: '',
  minPrice: '',
  maxPrice: '',
  minChange: '',
  maxChange: '',
  minVolumeUsd: '',
  maxVolumeUsd: '',
  minFunding: '',
  maxFunding: '',
  minOpenInterest: '',
  maxOpenInterest: '',
  onlyPositive: false,
  onlyNegative: false,
};

export type SortKey = 'symbol' | 'price' | 'priceChangePercent' | 'timeframeChangePercent' | 'quoteVolume' | 'volumeUsd' | 'volumeChangePercent' | 'high24h' | 'low24h' | 'fundingRate' | 'openInterest' | 'updatedAt';

/**
 * Performance of the current candle for one timeframe, e.g. interval `4h`
 * means: changePercent = (latest 4h candle close − its open) / open × 100,
 * where the latest candle may still be forming (isForming = true).
 */
export interface TimeframeChangePoint {
  recordId: string;
  symbol: string;
  marketType: MarketType;
  interval: Timeframe;
  /** Current candle change %: (candleClose − candleOpen) / candleOpen × 100 */
  changePercent: number;
  /** Previous completed candle change % (for reference), if available */
  previousChangePercent: number | null;
  candleOpen: number;
  candleClose: number;
  candleHigh: number;
  candleLow: number;
  candleOpenTime: number;
  candleCloseTime: number;
  /** True while the candle is still forming (now < candleCloseTime) */
  isForming: boolean;
  /**
   * Volume Change %: ((currentCandleVolume − averageVolume) / averageVolume) × 100,
   * where averageVolume is the mean BASE volume of the previous 20 COMPLETED
   * candles of this interval. Null when fewer than 20 completed candles exist.
   */
  volumeChangePercent: number | null;
  /** Volume of the latest (possibly forming) candle, base asset */
  currentVolume: number;
  /** Average base volume of previous 20 completed candles, if available */
  averageVolume: number | null;
  /** currentVolume / averageVolume (e.g. 2.5×), if available */
  volumeMultiplier: number | null;
  fetchedAt: number;
}

export interface Watchlist {
  id: string;
  name: string;
  symbols: string[]; // market record ids
  notes: Record<string, string>;
}

export type AlertCondition =
  | 'price_above'
  | 'price_below'
  | 'change_above'
  | 'change_below'
  | 'volume_above'
  | 'funding_above'
  | 'funding_below';

export interface AlertRule {
  id: string;
  recordId: string;
  condition: AlertCondition;
  threshold: number;
  enabled: boolean;
  recurring: boolean;
  lastTriggeredAt: number | null;
  createdAt: number;
}

export interface AlertEvent {
  id: string;
  recordId: string;
  message: string;
  triggeredAt: number;
  read: boolean;
}

export interface SavedScreener {
  id: string;
  name: string;
  filters: ScreenerFilters;
  sortKey: SortKey;
  sortDir: 'asc' | 'desc';
  timeframe: Timeframe;
  createdAt: number;
}

export interface ScanConfig {
  timeframe: Timeframe;
  lookback: number;
  minVolumeMultiplier: number;
  minQuoteVolumeUsd: number;
  minPriceMovePercent: number;
  topN: number;
}

export const DEFAULT_SCAN_CONFIG: ScanConfig = {
  timeframe: '15m',
  lookback: 20,
  minVolumeMultiplier: 2,
  minQuoteVolumeUsd: 1_000_000,
  minPriceMovePercent: 0.5,
  topN: 30,
};
