'use client';

import { useState } from 'react';
import { useAppStore } from '@/lib/store';
import { countActiveFilters } from '@/lib/filter';
import { timeframeLabel } from '@/lib/format';
import { inputCls, labelCls } from './ui';
import type { MarketType } from '@/lib/types';

const QUOTE_OPTIONS = ['USDT', 'USDC', 'BTC', 'ETH', 'BNB', 'FDUSD', 'USD'];

function NumField({ label, value, onChange, placeholder }: { label: string; value: string; onChange: (v: string) => void; placeholder?: string }) {
  return (
    <div>
      <label className={labelCls()}>{label}</label>
      <input className={inputCls()} value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder ?? 'Any'} inputMode="decimal" />
    </div>
  );
}

export default function FilterPanel() {
  const filters = useAppStore((s) => s.filters);
  const setFilters = useAppStore((s) => s.setFilters);
  const resetFilters = useAppStore((s) => s.resetFilters);
  const saveScreener = useAppStore((s) => s.saveScreener);
  const timeframe = useAppStore((s) => s.timeframe);
  const tfLabel = timeframeLabel(timeframe);
  const [name, setName] = useState('');
  const [open, setOpen] = useState(true);
  const active = countActiveFilters(filters);

  const toggleMarketType = (mt: MarketType) => {
    const has = filters.marketTypes.includes(mt);
    setFilters({ marketTypes: has ? filters.marketTypes.filter((x) => x !== mt) : [...filters.marketTypes, mt] });
  };

  const toggleQuote = (q: string) => {
    const has = filters.quoteAssets.includes(q);
    setFilters({ quoteAssets: has ? filters.quoteAssets.filter((x) => x !== q) : [...filters.quoteAssets, q] });
  };

  return (
    <div className="mb-4 rounded-lg border border-ink-700 bg-ink-900">
      <button onClick={() => setOpen((v) => !v)} className="flex w-full items-center justify-between px-3 py-2 text-sm font-semibold text-ink-200">
        <span>
          Advanced Filters {active > 0 && <span className="ml-1 rounded-full bg-brand px-1.5 text-2xs font-bold text-ink-950">{active} active</span>}
        </span>
        <span>{open ? '▲' : '▼'}</span>
      </button>

      {open && (
        <div className="grid gap-3 border-t border-ink-700 p-3 md:grid-cols-2 xl:grid-cols-4">
          <div>
            <label className={labelCls()}>Market mode</label>
            <div className="flex gap-1">
              {(['ALL', 'SPOT', 'FUTURES'] as const).map((m) => (
                <button
                  key={m}
                  onClick={() => setFilters({ marketMode: m })}
                  className={`flex-1 rounded px-2 py-1.5 text-xs font-semibold ${filters.marketMode === m ? 'bg-brand text-ink-950' : 'bg-ink-800 text-ink-400 hover:bg-ink-700'}`}
                >
                  {m}
                </button>
              ))}
            </div>
            <label className={`${labelCls()} mt-3`}>Market types</label>
            <div className="flex flex-wrap gap-1">
              {(['SPOT', 'USDT-M', 'COIN-M'] as MarketType[]).map((mt) => (
                <button
                  key={mt}
                  onClick={() => toggleMarketType(mt)}
                  className={`rounded px-2 py-1 text-xs font-semibold ${filters.marketTypes.includes(mt) ? 'bg-brand/20 text-brand' : 'bg-ink-800 text-ink-500'}`}
                >
                  {mt}
                </button>
              ))}
            </div>
            <label className={`${labelCls()} mt-3`}>Quote currency</label>
            <div className="flex flex-wrap gap-1">
              {QUOTE_OPTIONS.map((q) => (
                <button
                  key={q}
                  onClick={() => toggleQuote(q)}
                  className={`rounded px-2 py-1 text-xs font-semibold ${filters.quoteAssets.includes(q) ? 'bg-brand/20 text-brand' : 'bg-ink-800 text-ink-500'}`}
                >
                  {q}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <NumField label="Min price" value={filters.minPrice} onChange={(v) => setFilters({ minPrice: v })} />
            <NumField label="Max price" value={filters.maxPrice} onChange={(v) => setFilters({ maxPrice: v })} />
            <NumField label={`Min ${tfLabel} change %`} value={filters.minChange} onChange={(v) => setFilters({ minChange: v })} />
            <NumField label={`Max ${tfLabel} change %`} value={filters.maxChange} onChange={(v) => setFilters({ maxChange: v })} />
            <NumField label="Min volume USD" value={filters.minVolumeUsd} onChange={(v) => setFilters({ minVolumeUsd: v })} placeholder="e.g. 1000000" />
            <NumField label="Max volume USD" value={filters.maxVolumeUsd} onChange={(v) => setFilters({ maxVolumeUsd: v })} />
            <div className="col-span-2 flex gap-2">
              <button
                onClick={() => setFilters({ onlyPositive: !filters.onlyPositive, onlyNegative: false })}
                className={`flex-1 rounded px-2 py-1.5 text-xs font-semibold ${filters.onlyPositive ? 'bg-up/20 text-up' : 'bg-ink-800 text-ink-400'}`}
              >
                {tfLabel} positive only
              </button>
              <button
                onClick={() => setFilters({ onlyNegative: !filters.onlyNegative, onlyPositive: false })}
                className={`flex-1 rounded px-2 py-1.5 text-xs font-semibold ${filters.onlyNegative ? 'bg-down/20 text-down' : 'bg-ink-800 text-ink-400'}`}
              >
                {tfLabel} negative only
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <NumField label="Min funding %" value={filters.minFunding} onChange={(v) => setFilters({ minFunding: v })} />
            <NumField label="Max funding %" value={filters.maxFunding} onChange={(v) => setFilters({ maxFunding: v })} />
            <NumField label="Min open interest" value={filters.minOpenInterest} onChange={(v) => setFilters({ minOpenInterest: v })} />
            <NumField label="Max open interest" value={filters.maxOpenInterest} onChange={(v) => setFilters({ maxOpenInterest: v })} />
            <p className="col-span-2 text-2xs leading-relaxed text-ink-500">
              Change filters apply to the <strong className="text-brand">{tfLabel} candle change</strong> of the selected timeframe (change the timeframe above the table).
              The rolling 24H change remains a separate reference column. Funding / Open Interest populate from the Futures monitors.
            </p>
          </div>

          <div className="flex flex-col gap-2">
            <div>
              <label className={labelCls()}>Save current screener</label>
              <div className="flex gap-1">
                <input className={inputCls()} value={name} onChange={(e) => setName(e.target.value)} placeholder="Screener name" />
                <button
                  onClick={() => {
                    if (name.trim()) {
                      saveScreener(name.trim());
                      setName('');
                    }
                  }}
                  className="shrink-0 rounded bg-brand px-3 text-xs font-bold text-ink-950 hover:bg-brand-light"
                >
                  Save
                </button>
              </div>
            </div>
            <button onClick={resetFilters} className="rounded bg-ink-800 px-3 py-2 text-xs font-semibold text-ink-300 hover:bg-ink-700">
              Reset all filters
            </button>
            <p className="text-2xs leading-relaxed text-ink-500">
              All conditions combine with AND logic and update live as WebSocket ticks arrive.
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
