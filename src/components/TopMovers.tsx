'use client';

import { useMemo } from 'react';
import { useAppStore } from '@/lib/store';
import { withTimeframeChange } from '@/lib/filter';
import { fmtPrice, fmtUsd, timeframeLabel } from '@/lib/format';
import { Badge, EmptyState, LoadingState, Pct, TimeframeSelect } from './ui';

export default function TopMovers({ direction, limit = 30 }: { direction: 'gainers' | 'losers'; limit?: number }) {
  const markets = useAppStore((s) => s.markets);
  const setChartSymbol = useAppStore((s) => s.setChartSymbol);
  const timeframe = useAppStore((s) => s.timeframe);
  const setTimeframe = useAppStore((s) => s.setTimeframe);
  const tfPerformance = useAppStore((s) => s.tfPerformance);
  const tfInterval = useAppStore((s) => s.tfPerformanceInterval);
  const tfFetchedAt = useAppStore((s) => s.tfPerformanceFetchedAt);
  const tfLoading = useAppStore((s) => s.tfPerformanceLoading);
  const tfError = useAppStore((s) => s.tfPerformanceError);
  const loadTf = useAppStore((s) => s.loadTimeframePerformance);

  const tfLabel = timeframeLabel(timeframe);
  const tfMatches = tfInterval === timeframe;

  const { rows, covered } = useMemo(() => {
    const all = Object.values(markets);
    const enriched = withTimeframeChange(all, tfPerformance, tfInterval, timeframe);
    const withTf = enriched.filter((r) => r.timeframeChangePercent !== null && r.timeframeChangePercent !== undefined);
    const sorted = [...withTf].sort((a, b) =>
      direction === 'gainers'
        ? (b.timeframeChangePercent ?? 0) - (a.timeframeChangePercent ?? 0)
        : (a.timeframeChangePercent ?? 0) - (b.timeframeChangePercent ?? 0),
    );
    return { rows: sorted.slice(0, limit), covered: withTf.length };
  }, [markets, tfPerformance, tfInterval, timeframe, direction, limit]);

  const candleTimes = useMemo(() => {
    const pts = Object.values(tfPerformance);
    if (!tfMatches || pts.length === 0) return null;
    const first = pts.reduce((a, b) => (a.candleOpenTime < b.candleOpenTime ? a : b));
    return { openTime: first.candleOpenTime, closeTime: first.candleCloseTime };
  }, [tfPerformance, tfMatches]);

  if (Object.keys(markets).length === 0) return <LoadingState label="Connecting to Binance…" />;

  return (
    <div className="overflow-hidden rounded-lg border border-ink-700 bg-ink-900">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-ink-700 px-3 py-2">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-semibold text-ink-400">Timeframe:</span>
          <TimeframeSelect value={timeframe} onChange={setTimeframe} />
        </div>
        <div className="flex items-center gap-2 text-2xs text-ink-500">
          {tfMatches && tfFetchedAt ? (
            <span>
              Ranked by current <strong className="text-brand">{tfLabel} candle</strong> change · {covered.toLocaleString()} symbols
              {candleTimes ? ` · candle ${new Date(candleTimes.openTime).toLocaleTimeString('en-GB', { hour12: false })} → ${new Date(candleTimes.closeTime).toLocaleTimeString('en-GB', { hour12: false })}` : ''}
              {' '}· updated {new Date(tfFetchedAt).toLocaleTimeString('en-GB', { hour12: false })}
            </span>
          ) : (
            <span>Loading {tfLabel} candle data…</span>
          )}
          <button onClick={() => void loadTf()} disabled={tfLoading} className="rounded bg-ink-800 px-2 py-1 font-semibold text-ink-300 hover:bg-ink-700 disabled:opacity-50">
            ↻
          </button>
        </div>
      </div>

      {tfError && !tfMatches && (
        <p className="m-3 rounded border border-down/40 bg-down/10 px-3 py-2 text-sm text-down">
          ⚠ {tfError}{' '}
          <button onClick={() => void loadTf()} className="font-semibold underline">Retry {tfLabel} data</button>
        </p>
      )}

      {!tfMatches ? (
        <LoadingState label={`Loading ${timeframe} candle changes from Binance klines…`} />
      ) : rows.length === 0 ? (
        <EmptyState title={`No ${tfLabel} candle data yet`} hint="Press refresh — if Binance is unreachable the {TF} values stay empty instead of falling back to 24h numbers." />
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[840px] text-sm">
            <thead>
              <tr className="border-b border-ink-700 text-left text-2xs uppercase tracking-wider text-ink-500">
                <th className="px-3 py-2">#</th>
                <th className="px-3 py-2">Symbol</th>
                <th className="px-3 py-2">Market</th>
                <th className="px-3 py-2 text-right">Price</th>
                <th className="px-3 py-2 text-right text-brand">{tfLabel} change</th>
                <th className="px-3 py-2 text-right">24h change</th>
                <th className="px-3 py-2 text-right">Volume USD</th>
                <th className="px-3 py-2 text-right" title={`Current ${timeframe} candle volume vs average of previous 20 completed candles`}>Volume Change %</th>
                <th className="px-3 py-2 text-right">24H High / Low</th>
                <th className="px-3 py-2" />
              </tr>
            </thead>
            <tbody>
              {rows.map((r, i) => (
                <tr key={r.id} className="border-b border-ink-800 hover:bg-ink-850">
                  <td className="px-3 py-2 text-ink-500">{i + 1}</td>
                  <td className="px-3 py-2 font-bold text-ink-100">{r.baseAsset}<span className="font-normal text-ink-500">/{r.quoteAsset}</span></td>
                  <td className="px-3 py-2"><Badge tone={r.marketType === 'SPOT' ? 'neutral' : 'brand'}>{r.marketType}</Badge></td>
                  <td className="px-3 py-2 text-right font-mono">${fmtPrice(r.price)}</td>
                  <td className="px-3 py-2 text-right font-bold"><Pct value={r.timeframeChangePercent ?? null} /></td>
                  <td className="px-3 py-2 text-right"><Pct value={r.priceChangePercent} /></td>
                  <td className="px-3 py-2 text-right font-mono text-ink-300">{fmtUsd(r.volumeUsd)}</td>
                  <td className="px-3 py-2 text-right"><Pct value={r.volumeChangePercent ?? null} /></td>
                  <td className="px-3 py-2 text-right font-mono text-2xs"><span className="text-up">{fmtPrice(r.high24h)}</span> / <span className="text-down">{fmtPrice(r.low24h)}</span></td>
                  <td className="px-3 py-2"><button onClick={() => setChartSymbol(r.id)} className="rounded bg-ink-800 px-2 py-1 text-xs hover:bg-ink-700">📈</button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
