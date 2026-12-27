'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { useAppStore } from '@/lib/store';
import { fmtCompact, fmtPrice } from '@/lib/format';
import { OI_REGIME_INFO, oiRegime } from '@/lib/indicators';
import { Badge, EmptyState, Pct, inputCls, labelCls } from './ui';
import type { OiRegime } from '@/lib/indicators';

interface HistPoint { time: number; openInterest: number; price: number }

export default function OpenInterestPanel() {
  const markets = useAppStore((s) => s.markets);
  const setChartSymbol = useAppStore((s) => s.setChartSymbol);

  const [market, setMarket] = useState<'USDT-M' | 'COIN-M'>('USDT-M');
  const [symbol, setSymbol] = useState('BTCUSDT');
  const [currentOi, setCurrentOi] = useState<number | null>(null);
  const [history, setHistory] = useState<HistPoint[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fetchedAt, setFetchedAt] = useState<number | null>(null);

  const futuresSymbols = useMemo(
    () =>
      Object.values(markets)
        .filter((r) => r.marketType === market)
        .sort((a, b) => (b.volumeUsd ?? b.quoteVolume) - (a.volumeUsd ?? a.quoteVolume))
        .slice(0, 80)
        .map((r) => r.symbol),
    [markets, market],
  );

  const load = useCallback(async () => {
    if (!symbol) return;
    setLoading(true);
    setError(null);
    try {
      const param = market === 'USDT-M' ? 'usdtm' : 'coinm';
      const res = await fetch(`/api/open-interest?market=${param}&symbol=${encodeURIComponent(symbol)}&history=1`);
      const j = await res.json();
      if (!res.ok) throw new Error(j.error ?? 'Open Interest fetch failed');
      setCurrentOi(Number(j.current.openInterest));
      setHistory((j.history ?? []) as HistPoint[]);
      setFetchedAt(Date.now());
      useAppStore.setState((s) => {
        const id = `${market}:${symbol}`;
        if (!s.markets[id]) return s;
        return { markets: { ...s.markets, [id]: { ...s.markets[id], openInterest: Number(j.current.openInterest) } } };
      });
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Open Interest fetch failed');
    } finally {
      setLoading(false);
    }
  }, [market, symbol]);

  useEffect(() => { void load(); }, [load]);
  useEffect(() => {
    const t = setInterval(() => void load(), 30_000);
    return () => clearInterval(t);
  }, [load]);

  const record = markets[`${market}:${symbol}`];
  const first = history[0];
  const oiChangePct = first && currentOi !== null && first.openInterest > 0 ? ((currentOi - first.openInterest) / first.openInterest) * 100 : null;
  const priceChangePct = record ? record.priceChangePercent : null;
  const regime: OiRegime | null = oiChangePct !== null && priceChangePct !== null ? oiRegime(priceChangePct, oiChangePct) : null;

  // Tiny sparkline from OI history values
  const spark = useMemo(() => {
    if (history.length < 2) return null;
    const vals = history.map((h) => h.openInterest);
    const min = Math.min(...vals);
    const max = Math.max(...vals);
    const range = max - min || 1;
    const pts = vals.map((v, i) => `${(i / (vals.length - 1)) * 100},${28 - ((v - min) / range) * 24}`).join(' ');
    return pts;
  }, [history]);

  return (
    <div className="overflow-hidden rounded-lg border border-ink-700 bg-ink-900">
      <div className="flex flex-wrap items-end gap-2 border-b border-ink-700 px-3 py-3">
        <div>
          <label className={labelCls()}>Market</label>
          <div className="flex gap-1">
            {(['USDT-M', 'COIN-M'] as const).map((m) => (
              <button key={m} onClick={() => { setMarket(m); setSymbol(m === 'USDT-M' ? 'BTCUSDT' : 'BTCUSD_PERP'); }} className={`rounded px-3 py-1.5 text-xs font-semibold ${market === m ? 'bg-brand text-ink-950' : 'bg-ink-800 text-ink-400'}`}>
                {m}
              </button>
            ))}
          </div>
        </div>
        <div className="w-56">
          <label className={labelCls()}>Symbol</label>
          <select className={inputCls()} value={symbol} onChange={(e) => setSymbol(e.target.value)}>
            {!futuresSymbols.includes(symbol) && <option value={symbol}>{symbol}</option>}
            {futuresSymbols.map((s) => <option key={s} value={s}>{s}</option>)}
          </select>
        </div>
        <button onClick={() => void load()} disabled={loading} className="rounded bg-brand px-4 py-2 text-sm font-bold text-ink-950 hover:bg-brand-light disabled:opacity-50">
          {loading ? 'Loading…' : '↻ Refresh OI'}
        </button>
        <button onClick={() => setChartSymbol(`${market}:${symbol}`)} className="rounded bg-ink-800 px-3 py-2 text-xs font-semibold text-ink-300 hover:bg-ink-700">📈 Chart</button>
        {fetchedAt && <span className="text-2xs text-ink-500">Polled {new Date(fetchedAt).toLocaleTimeString('en-GB', { hour12: false })} · auto 30s</span>}
      </div>

      {error && <p className="m-3 rounded border border-down/40 bg-down/10 px-3 py-2 text-sm text-down">⚠ {error}</p>}

      {!error && currentOi === null && !loading && <EmptyState title="Select a futures symbol" hint="Open Interest is fetched live from Binance REST (it is not available as a public WebSocket stream)." />}

      {currentOi !== null && (
        <div className="grid gap-3 p-3 md:grid-cols-4">
          <div className="rounded border border-ink-700 bg-ink-850 p-3">
            <div className="text-2xs uppercase tracking-wider text-ink-500">Current Open Interest</div>
            <div className="mt-1 font-mono text-xl font-bold text-ink-100">{fmtCompact(currentOi)}</div>
            <div className="text-2xs text-ink-500">{market === 'USDT-M' ? 'contracts (base-asset units)' : 'contracts (USD per contract)'}</div>
          </div>
          <div className="rounded border border-ink-700 bg-ink-850 p-3">
            <div className="text-2xs uppercase tracking-wider text-ink-500">OI change (history window)</div>
            <div className="mt-1"><Pct value={oiChangePct} /></div>
            <div className="text-2xs text-ink-500">{first ? `${new Date(first.time).toLocaleTimeString('en-GB')} → now` : '—'}</div>
          </div>
          <div className="rounded border border-ink-700 bg-ink-850 p-3">
            <div className="text-2xs uppercase tracking-wider text-ink-500">Price (24h)</div>
            <div className="mt-1 font-mono text-xl font-bold text-ink-100">{record ? `$${fmtPrice(record.price)}` : '—'} <Pct value={priceChangePct} /></div>
            <div className="text-2xs text-ink-500">Rolling 24h ticker change</div>
          </div>
          <div className="rounded border border-ink-700 bg-ink-850 p-3">
            <div className="text-2xs uppercase tracking-wider text-ink-500">OI history (5m)</div>
            {spark ? (
              <svg viewBox="0 0 100 32" className="mt-1 h-8 w-full" preserveAspectRatio="none">
                <polyline points={spark} fill="none" stroke="#f0b90b" strokeWidth="1.5" />
              </svg>
            ) : <div className="mt-2 text-xs text-ink-500">History unavailable</div>}
            <div className="text-2xs text-ink-500">{history.length} points</div>
          </div>

          {regime && (
            <div className="rounded border border-brand/40 bg-brand/5 p-3 md:col-span-4">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-bold text-ink-100">Regime:</span>
                <Badge tone="brand">{OI_REGIME_INFO[regime].label}</Badge>
              </div>
              <p className="mt-1 text-sm text-ink-300">{OI_REGIME_INFO[regime].description}</p>
            </div>
          )}

          <div className="grid gap-2 text-xs text-ink-400 md:col-span-4 md:grid-cols-4">
            {(Object.keys(OI_REGIME_INFO) as OiRegime[]).map((k) => (
              <div key={k} className={`rounded border p-2 ${regime === k ? 'border-brand/50 bg-brand/10' : 'border-ink-700 bg-ink-850'}`}>
                <div className="font-bold text-ink-200">{OI_REGIME_INFO[k].label}</div>
                <div className="mt-1 leading-relaxed">{OI_REGIME_INFO[k].description}</div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
