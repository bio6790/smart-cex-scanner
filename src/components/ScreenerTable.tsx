'use client';

import { useMemo, useState } from 'react';
import { useAppStore } from '@/lib/store';
import { applyFilters, sortRecords } from '@/lib/filter';
import { downloadCsv, fmtCompact, fmtFunding, fmtPrice, fmtUsd, toCsv } from '@/lib/format';
import { Badge, EmptyState, LoadingState, Pct } from './ui';
import type { MarketRecord, SortKey } from '@/lib/types';

const COLUMNS: { key: string; label: string; sortKey?: SortKey; align?: 'right' | 'left' }[] = [
  { key: 'symbol', label: 'Symbol', sortKey: 'symbol' },
  { key: 'marketType', label: 'Market' },
  { key: 'price', label: 'Price', sortKey: 'price', align: 'right' },
  { key: 'change', label: 'Change %', sortKey: 'priceChangePercent', align: 'right' },
  { key: 'volumeUsd', label: 'Volume USD', sortKey: 'volumeUsd', align: 'right' },
  { key: 'quoteVolume', label: 'Vol (quote)', sortKey: 'quoteVolume', align: 'right' },
  { key: 'high', label: 'High 24H', sortKey: 'high24h', align: 'right' },
  { key: 'low', label: 'Low 24H', sortKey: 'low24h', align: 'right' },
  { key: 'funding', label: 'Funding', sortKey: 'fundingRate', align: 'right' },
  { key: 'oi', label: 'Open Interest', sortKey: 'openInterest', align: 'right' },
  { key: 'updated', label: 'Updated', sortKey: 'updatedAt', align: 'right' },
  { key: 'actions', label: 'Actions' },
];

const PAGE_SIZE = 150;

export default function ScreenerTable({ preset }: { preset?: { marketMode?: 'ALL' | 'SPOT' | 'FUTURES'; onlyPositive?: boolean; onlyNegative?: boolean } }) {
  const markets = useAppStore((s) => s.markets);
  const filters = useAppStore((s) => s.filters);
  const sortKey = useAppStore((s) => s.sortKey);
  const sortDir = useAppStore((s) => s.sortDir);
  const setSort = useAppStore((s) => s.setSort);
  const setChartSymbol = useAppStore((s) => s.setChartSymbol);
  const watchlists = useAppStore((s) => s.watchlists);
  const toggleWatchSymbol = useAppStore((s) => s.toggleWatchSymbol);
  const [visibleCols, setVisibleCols] = useState<string[]>(COLUMNS.map((c) => c.key));
  const [shown, setShown] = useState(PAGE_SIZE);
  const [showCols, setShowCols] = useState(false);

  const all = useMemo(() => Object.values(markets), [markets]);
  const filtered = useMemo(() => {
    const f = {
      ...filters,
      marketMode: preset?.marketMode ?? filters.marketMode,
      onlyPositive: preset?.onlyPositive ?? filters.onlyPositive,
      onlyNegative: preset?.onlyNegative ?? filters.onlyNegative,
    };
    return sortRecords(applyFilters(all, f), sortKey, sortDir);
  }, [all, filters, sortKey, sortDir, preset]);

  const rows = filtered.slice(0, shown);
  const inWatchlist = (id: string) => watchlists.some((w) => w.symbols.includes(id));

  const exportCsv = () => {
    const csv = toCsv(
      filtered.map((r) => ({
        symbol: r.symbol,
        market: r.marketType,
        price: r.price,
        changePercent: r.priceChangePercent,
        volumeUsd: r.volumeUsd,
        quoteVolume: r.quoteVolume,
        high24h: r.high24h,
        low24h: r.low24h,
        fundingRate: r.fundingRate,
        openInterest: r.openInterest,
        updatedAt: new Date(r.updatedAt).toISOString(),
      })),
      ['symbol', 'market', 'price', 'changePercent', 'volumeUsd', 'quoteVolume', 'high24h', 'low24h', 'fundingRate', 'openInterest', 'updatedAt'],
    );
    downloadCsv(`smart-cex-scanner-${Date.now()}.csv`, csv);
  };

  if (all.length === 0) return <LoadingState label="Connecting to Binance streams…" />;

  return (
    <div className="overflow-hidden rounded-lg border border-ink-700 bg-ink-900">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-ink-700 px-3 py-2">
        <span className="text-sm font-semibold text-ink-200">
          {filtered.length.toLocaleString()} symbols <span className="text-ink-500">· {all.length.toLocaleString()} total</span>
        </span>
        <div className="flex items-center gap-2">
          <div className="relative">
            <button onClick={() => setShowCols((v) => !v)} className="rounded bg-ink-800 px-2.5 py-1.5 text-xs text-ink-300 hover:bg-ink-700">
              Columns ▾
            </button>
            {showCols && (
              <div className="absolute right-0 z-20 mt-1 w-44 rounded border border-ink-700 bg-ink-850 p-2 shadow-xl">
                {COLUMNS.map((c) => (
                  <label key={c.key} className="flex cursor-pointer items-center gap-2 py-1 text-xs text-ink-300">
                    <input
                      type="checkbox"
                      checked={visibleCols.includes(c.key)}
                      onChange={(e) =>
                        setVisibleCols((v) => (e.target.checked ? [...v, c.key] : v.filter((x) => x !== c.key)))
                      }
                    />
                    {c.label}
                  </label>
                ))}
              </div>
            )}
          </div>
          <button onClick={exportCsv} className="rounded bg-ink-800 px-2.5 py-1.5 text-xs text-ink-300 hover:bg-ink-700">
            Export CSV
          </button>
        </div>
      </div>

      {filtered.length === 0 ? (
        <EmptyState title="No symbols match the current filters" hint="Try widening the price / volume ranges or clearing the search." />
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[900px] text-sm">
            <thead>
              <tr className="border-b border-ink-700 text-left text-2xs uppercase tracking-wider text-ink-500">
                {COLUMNS.filter((c) => visibleCols.includes(c.key)).map((c) => (
                  <th key={c.key} className={`px-3 py-2 font-semibold ${c.align === 'right' ? 'text-right' : ''}`}>
                    {c.sortKey ? (
                      <button onClick={() => setSort(c.sortKey!)} className="hover:text-brand">
                        {c.label} {sortKey === c.sortKey ? (sortDir === 'desc' ? '▼' : '▲') : ''}
                      </button>
                    ) : (
                      c.label
                    )}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((r: MarketRecord) => (
                <tr key={r.id} className="border-b border-ink-800 hover:bg-ink-850">
                  {visibleCols.includes('symbol') && (
                    <td className="px-3 py-2">
                      <span className="font-bold text-ink-100">{r.baseAsset}</span>
                      <span className="text-ink-500">/{r.quoteAsset}</span>
                      <span className="ml-1 text-2xs text-ink-500">{r.symbol}</span>
                    </td>
                  )}
                  {visibleCols.includes('marketType') && (
                    <td className="px-3 py-2">
                      <Badge tone={r.marketType === 'SPOT' ? 'neutral' : 'brand'}>{r.marketType}</Badge>
                    </td>
                  )}
                  {visibleCols.includes('price') && <td className="px-3 py-2 text-right font-mono text-ink-100">{fmtPrice(r.price)}</td>}
                  {visibleCols.includes('change') && (
                    <td className="px-3 py-2 text-right">
                      <Pct value={r.priceChangePercent} />
                    </td>
                  )}
                  {visibleCols.includes('volumeUsd') && <td className="px-3 py-2 text-right font-mono text-ink-300">{fmtUsd(r.volumeUsd)}</td>}
                  {visibleCols.includes('quoteVolume') && (
                    <td className="px-3 py-2 text-right font-mono text-ink-400">
                      {fmtCompact(r.quoteVolume)} <span className="text-2xs">{r.quoteAsset}</span>
                    </td>
                  )}
                  {visibleCols.includes('high') && <td className="px-3 py-2 text-right font-mono text-up">{fmtPrice(r.high24h)}</td>}
                  {visibleCols.includes('low') && <td className="px-3 py-2 text-right font-mono text-down">{fmtPrice(r.low24h)}</td>}
                  {visibleCols.includes('funding') && (
                    <td className="px-3 py-2 text-right font-mono">
                      {r.fundingRate === null ? <span className="text-ink-500">—</span> : <span className={r.fundingRate >= 0 ? 'text-up' : 'text-down'}>{fmtFunding(r.fundingRate)}</span>}
                    </td>
                  )}
                  {visibleCols.includes('oi') && <td className="px-3 py-2 text-right font-mono text-ink-300">{fmtCompact(r.openInterest)}</td>}
                  {visibleCols.includes('updated') && (
                    <td className="px-3 py-2 text-right font-mono text-2xs text-ink-500">{new Date(r.updatedAt).toLocaleTimeString('en-GB', { hour12: false })}</td>
                  )}
                  {visibleCols.includes('actions') && (
                    <td className="px-3 py-2">
                      <div className="flex items-center gap-1">
                        <button onClick={() => setChartSymbol(r.id)} className="rounded bg-ink-800 px-2 py-1 text-xs hover:bg-ink-700" title="Open chart">
                          📈
                        </button>
                        <button
                          onClick={() => toggleWatchSymbol(watchlists[0]?.id ?? 'default', r.id)}
                          className={`rounded px-2 py-1 text-xs ${inWatchlist(r.id) ? 'bg-brand/20 text-brand' : 'bg-ink-800 hover:bg-ink-700'}`}
                          title="Toggle in first watchlist"
                        >
                          ★
                        </button>
                        <a href="/alerts" className="rounded bg-ink-800 px-2 py-1 text-xs hover:bg-ink-700" title="Create alert">
                          🔔
                        </a>
                      </div>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {filtered.length > shown && (
        <div className="border-t border-ink-700 px-3 py-2 text-center">
          <button onClick={() => setShown((s) => s + PAGE_SIZE)} className="rounded bg-ink-800 px-4 py-1.5 text-xs text-ink-300 hover:bg-ink-700">
            Show more ({(filtered.length - shown).toLocaleString()} remaining)
          </button>
        </div>
      )}
    </div>
  );
}
