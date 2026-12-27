'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { useAppStore } from '@/lib/store';
import { fmtFunding, fmtPrice } from '@/lib/format';
import { Badge, EmptyState, inputCls } from './ui';

interface FundingApiRow {
  symbol: string;
  markPrice: number;
  indexPrice: number;
  lastFundingRate: number;
  nextFundingTime: number;
  time: number;
}

export default function FundingPanel() {
  const setChartSymbol = useAppStore((s) => s.setChartSymbol);
  const [market, setMarket] = useState<'usdtm' | 'coinm'>('usdtm');
  const [rows, setRows] = useState<FundingApiRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sort, setSort] = useState<'desc' | 'asc'>('desc');
  const [search, setSearch] = useState('');
  const [fetchedAt, setFetchedAt] = useState<number | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/funding?market=${market}`);
      const j = await res.json();
      if (!res.ok) throw new Error(j.error ?? 'Funding fetch failed');
      const data = j.data as FundingApiRow[];
      setRows(data);
      setFetchedAt(j.fetchedAt);
      // Merge real funding rates + mark prices into the live store records.
      const mt = market === 'usdtm' ? 'USDT-M' : 'COIN-M';
      useAppStore.setState((s) => {
        const markets = { ...s.markets };
        for (const r of data) {
          const id = `${mt}:${r.symbol}`;
          if (markets[id]) markets[id] = { ...markets[id], fundingRate: r.lastFundingRate, markPrice: r.markPrice };
        }
        return { markets };
      });
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Funding fetch failed');
    } finally {
      setLoading(false);
    }
  }, [market]);

  useEffect(() => { void load(); }, [load]);
  useEffect(() => {
    const t = setInterval(() => void load(), 60_000);
    return () => clearInterval(t);
  }, [load]);

  const sorted = useMemo(() => {
    const q = search.trim().toUpperCase();
    const filtered = q ? rows.filter((r) => r.symbol.includes(q)) : rows;
    return [...filtered].sort((a, b) => (sort === 'desc' ? b.lastFundingRate - a.lastFundingRate : a.lastFundingRate - b.lastFundingRate));
  }, [rows, sort, search]);

  const extremes = useMemo(() => {
    if (!rows.length) return null;
    const max = rows.reduce((a, b) => (b.lastFundingRate > a.lastFundingRate ? b : a));
    const min = rows.reduce((a, b) => (b.lastFundingRate < a.lastFundingRate ? b : a));
    return { max, min };
  }, [rows]);

  return (
    <div className="overflow-hidden rounded-lg border border-ink-700 bg-ink-900">
      <div className="flex flex-wrap items-end gap-2 border-b border-ink-700 px-3 py-3">
        <div className="flex gap-1">
          {(['usdtm', 'coinm'] as const).map((m) => (
            <button key={m} onClick={() => setMarket(m)} className={`rounded px-3 py-1.5 text-xs font-semibold ${market === m ? 'bg-brand text-ink-950' : 'bg-ink-800 text-ink-400'}`}>
              {m === 'usdtm' ? 'USDⓈ-M' : 'COIN-M'}
            </button>
          ))}
        </div>
        <div className="w-48">
          <input className={inputCls()} value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Filter symbol…" />
        </div>
        <button onClick={() => setSort((s) => (s === 'desc' ? 'asc' : 'desc'))} className="rounded bg-ink-800 px-3 py-2 text-xs font-semibold text-ink-300 hover:bg-ink-700">
          Sort: {sort === 'desc' ? 'Highest funding first ▼' : 'Lowest funding first ▲'}
        </button>
        <button onClick={() => void load()} disabled={loading} className="rounded bg-brand px-4 py-2 text-sm font-bold text-ink-950 hover:bg-brand-light disabled:opacity-50">
          {loading ? 'Loading…' : '↻ Refresh'}
        </button>
        {fetchedAt && <span className="text-2xs text-ink-500">Updated {new Date(fetchedAt).toLocaleTimeString('en-GB', { hour12: false })}</span>}
      </div>

      <p className="border-b border-ink-800 px-3 py-2 text-xs leading-relaxed text-ink-500">
        Funding is a periodic payment between long and short contract holders (not a fee to Binance). Positive funding means longs pay shorts; negative means shorts pay longs.
        Funding does <strong className="text-ink-300">not</strong> by itself predict price direction — extreme funding shows crowded positioning.
      </p>

      {error && <p className="m-3 rounded border border-down/40 bg-down/10 px-3 py-2 text-sm text-down">⚠ {error}</p>}
      {extremes && (
        <div className="flex flex-wrap gap-2 border-b border-ink-800 px-3 py-2 text-xs">
          <span>Highest: <strong className="text-up">{extremes.max.symbol} {fmtFunding(extremes.max.lastFundingRate)}</strong></span>
          <span>Lowest: <strong className="text-down">{extremes.min.symbol} {fmtFunding(extremes.min.lastFundingRate)}</strong></span>
        </div>
      )}

      {rows.length === 0 && !loading && !error ? (
        <EmptyState title="No funding data yet" hint="Press Refresh — data comes live from Binance premiumIndex." />
      ) : (
        <div className="max-h-[560px] overflow-auto">
          <table className="w-full min-w-[760px] text-sm">
            <thead className="sticky top-0 bg-ink-900">
              <tr className="border-b border-ink-700 text-left text-2xs uppercase tracking-wider text-ink-500">
                <th className="px-3 py-2">Symbol</th>
                <th className="px-3 py-2 text-right">Funding rate</th>
                <th className="px-3 py-2 text-right">Annualized*</th>
                <th className="px-3 py-2 text-right">Mark price</th>
                <th className="px-3 py-2 text-right">Index price</th>
                <th className="px-3 py-2 text-right">Premium</th>
                <th className="px-3 py-2 text-right">Next funding</th>
                <th className="px-3 py-2" />
              </tr>
            </thead>
            <tbody>
              {sorted.map((r) => {
                const premium = r.indexPrice > 0 ? ((r.markPrice - r.indexPrice) / r.indexPrice) * 100 : 0;
                const annual = r.lastFundingRate * 100 * 3 * 365;
                const mt = market === 'usdtm' ? 'USDT-M' : 'COIN-M';
                return (
                  <tr key={r.symbol} className="border-b border-ink-800 hover:bg-ink-850">
                    <td className="px-3 py-2 font-bold text-ink-100">{r.symbol}</td>
                    <td className={`px-3 py-2 text-right font-mono font-bold ${r.lastFundingRate >= 0 ? 'text-up' : 'text-down'}`}>{fmtFunding(r.lastFundingRate)}</td>
                    <td className="px-3 py-2 text-right font-mono text-ink-400">{annual.toFixed(1)}%</td>
                    <td className="px-3 py-2 text-right font-mono">${fmtPrice(r.markPrice)}</td>
                    <td className="px-3 py-2 text-right font-mono text-ink-400">${fmtPrice(r.indexPrice)}</td>
                    <td className="px-3 py-2 text-right font-mono text-ink-400">{premium.toFixed(3)}%</td>
                    <td className="px-3 py-2 text-right font-mono text-2xs text-ink-400">
                      {r.nextFundingTime ? new Date(r.nextFundingTime).toLocaleString('en-GB', { hour12: false }) : '—'}
                    </td>
                    <td className="px-3 py-2">
                      <button onClick={() => setChartSymbol(`${mt}:${r.symbol}`)} className="rounded bg-ink-800 px-2 py-1 text-xs hover:bg-ink-700">📈</button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      <p className="px-3 py-2 text-2xs text-ink-500">*Annualized estimate = rate × 3 funding periods/day × 365. Actual funding interval can vary by symbol.</p>
    </div>
  );
}
