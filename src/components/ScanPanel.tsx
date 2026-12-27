'use client';

import { useCallback, useEffect, useState } from 'react';
import { useAppStore } from '@/lib/store';
import { fmtCompact, fmtPrice, fmtUsd, timeframeLabel } from '@/lib/format';
import { Badge, EmptyState, Pct, TimeframeSelect, inputCls, labelCls } from './ui';
import type { Timeframe } from '@/lib/types';

export interface ScanRow {
  recordId: string;
  symbol: string;
  marketType: string;
  price: number;
  priceChangePercent: number;
  timeframeChangePercent?: number | null;
  volumeUsd: number | null;
  timeframe: Timeframe;
  detectedAt: number;
  reasons: string[];
  metrics: Record<string, number | string | boolean | null>;
}

export type ScanKind = 'volume-spike' | 'breakout' | 'momentum' | 'early-pump' | 'early-dump' | 'smart';

function metricCell(kind: ScanKind, row: ScanRow) {
  const m = row.metrics;
  switch (kind) {
    case 'volume-spike':
      return (
        <>
          <td className="px-3 py-2 text-right"><Badge tone="warn">{Number(m.multiplier ?? 0).toFixed(2)}×</Badge></td>
          <td className="px-3 py-2 text-right font-mono text-ink-400">{fmtCompact(Number(m.averageVolume ?? 0))} avg</td>
        </>
      );
    case 'breakout':
      return (
        <>
          <td className="px-3 py-2 text-right font-mono text-up">+{Number(m.breakoutPercent ?? 0).toFixed(2)}%</td>
          <td className="px-3 py-2 text-right">{m.confirmed ? <Badge tone="up">Close-confirmed</Badge> : <Badge tone="warn">Intrabar</Badge>}</td>
        </>
      );
    case 'momentum':
      return (
        <>
          <td className="px-3 py-2 text-right"><Badge tone={m.trend === 'bullish' ? 'up' : m.trend === 'bearish' ? 'down' : 'neutral'}>{String(m.trend)}</Badge></td>
          <td className="px-3 py-2 text-right font-mono text-ink-300">RSI {Number(m.rsi ?? NaN).toFixed(0)} · ADX {Number(m.adx ?? NaN).toFixed(0)}</td>
        </>
      );
    case 'early-pump':
    case 'early-dump':
      return (
        <>
          <td className="px-3 py-2 text-right"><Badge tone={kind === 'early-pump' ? 'up' : 'down'}>Strength {Number(m.strength ?? 0)}</Badge></td>
          <td className="px-3 py-2 text-right text-xs text-ink-400">{String(m.label ?? '')}</td>
        </>
      );
    case 'smart':
      return (
        <>
          <td className="px-3 py-2 text-right"><Badge tone={Number(m.bullishScore ?? 0) >= Number(m.bearishScore ?? 0) ? 'up' : 'down'}>🐂 {Number(m.bullishScore ?? 0)} · 🐻 {Number(m.bearishScore ?? 0)}</Badge></td>
          <td className="px-3 py-2 text-right text-xs text-ink-400">{String(m.direction)}</td>
        </>
      );
  }
}

export default function ScanPanel({ kind, compact = false }: { kind: ScanKind; compact?: boolean }) {
  const timeframe = useAppStore((s) => s.timeframe);
  const setTimeframe = useAppStore((s) => s.setTimeframe);
  const setChartSymbol = useAppStore((s) => s.setChartSymbol);

  const [lookback, setLookback] = useState(20);
  const [minMultiplier, setMinMultiplier] = useState(2);
  const [minQuoteVolumeUsd, setMinQuoteVolumeUsd] = useState(1_000_000);
  const [topN, setTopN] = useState(30);
  const [market, setMarket] = useState<'all' | 'spot' | 'usdtm' | 'coinm'>('all');
  const [auto, setAuto] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [rows, setRows] = useState<ScanRow[]>([]);
  const [scannedAt, setScannedAt] = useState<number | null>(null);
  const [expanded, setExpanded] = useState<string | null>(null);

  const run = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const qs = new URLSearchParams({
        kind, interval: timeframe, lookback: String(lookback), minMultiplier: String(minMultiplier),
        minQuoteVolumeUsd: String(minQuoteVolumeUsd), topN: String(topN), market,
      });
      const res = await fetch(`/api/scan?${qs.toString()}`);
      const j = await res.json();
      if (!res.ok) throw new Error(j.error ?? 'Scan failed');
      setRows(j.data as ScanRow[]);
      setScannedAt(j.scannedAt);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Scan failed');
    } finally {
      setLoading(false);
    }
  }, [kind, timeframe, lookback, minMultiplier, minQuoteVolumeUsd, topN, market]);

  useEffect(() => { void run(); }, [run]);
  useEffect(() => {
    if (!auto) return;
    const t = setInterval(() => void run(), 45_000);
    return () => clearInterval(t);
  }, [auto, run]);

  const shown = compact ? rows.slice(0, 10) : rows;

  return (
    <div className="overflow-hidden rounded-lg border border-ink-700 bg-ink-900">
      <div className="flex flex-wrap items-end gap-2 border-b border-ink-700 px-3 py-3">
        <div>
          <label className={labelCls()}>Timeframe</label>
          <TimeframeSelect value={timeframe} onChange={setTimeframe} />
        </div>
        <div className="w-24">
          <label className={labelCls()}>Lookback</label>
          <input type="number" min={5} max={100} className={inputCls()} value={lookback} onChange={(e) => setLookback(Number(e.target.value) || 20)} />
        </div>
        {kind === 'volume-spike' && (
          <div className="w-28">
            <label className={labelCls()}>Min multiplier ×</label>
            <input type="number" min={1} step={0.5} className={inputCls()} value={minMultiplier} onChange={(e) => setMinMultiplier(Number(e.target.value) || 2)} />
          </div>
        )}
        <div className="w-36">
          <label className={labelCls()}>Min vol USD</label>
          <input type="number" min={0} step={100000} className={inputCls()} value={minQuoteVolumeUsd} onChange={(e) => setMinQuoteVolumeUsd(Number(e.target.value) || 0)} />
        </div>
        <div className="w-28">
          <label className={labelCls()}>Scan top-N</label>
          <input type="number" min={5} max={60} className={inputCls()} value={topN} onChange={(e) => setTopN(Number(e.target.value) || 30)} />
        </div>
        <div className="w-32">
          <label className={labelCls()}>Market</label>
          <select className={inputCls()} value={market} onChange={(e) => setMarket(e.target.value as typeof market)}>
            <option value="all">All markets</option>
            <option value="spot">Spot</option>
            <option value="usdtm">USDⓈ-M</option>
            <option value="coinm">COIN-M</option>
          </select>
        </div>
        <button onClick={() => void run()} disabled={loading} className="rounded bg-brand px-4 py-2 text-sm font-bold text-ink-950 hover:bg-brand-light disabled:opacity-50">
          {loading ? 'Scanning…' : '▶ Scan now'}
        </button>
        <button onClick={() => setAuto((v) => !v)} className={`rounded px-3 py-2 text-xs font-semibold ${auto ? 'bg-up/20 text-up' : 'bg-ink-800 text-ink-400'}`}>
          Auto-refresh 45s {auto ? 'ON' : 'OFF'}
        </button>
        {scannedAt && <span className="text-2xs text-ink-500">Scanned {new Date(scannedAt).toLocaleTimeString('en-GB', { hour12: false })} · {rows.length} results</span>}
      </div>

      {error && <p className="m-3 rounded border border-down/40 bg-down/10 px-3 py-2 text-sm text-down">⚠ {error}</p>}
      {loading && rows.length === 0 && <p className="py-12 text-center text-sm text-ink-500">Analyzing real Binance candles (top by USD volume)…</p>}
      {!loading && rows.length === 0 && !error && (
        <EmptyState title="No detections right now" hint="Nothing met the current thresholds among the scanned symbols. Lower the multiplier / minimum volume or widen the lookback, then scan again. Absence of a signal is information too." />
      )}

      {shown.length > 0 && (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[820px] text-sm">
            <thead>
              <tr className="border-b border-ink-700 text-left text-2xs uppercase tracking-wider text-ink-500">
                <th className="px-3 py-2">Symbol</th>
                <th className="px-3 py-2">Market</th>
                <th className="px-3 py-2 text-right">Price</th>
                <th className="px-3 py-2 text-right text-brand">{timeframeLabel(timeframe)} %</th>
                <th className="px-3 py-2 text-right">24h %</th>
                <th className="px-3 py-2 text-right">Signal</th>
                <th className="px-3 py-2 text-right">Detail</th>
                <th className="px-3 py-2 text-right">Vol USD</th>
                <th className="px-3 py-2" />
              </tr>
            </thead>
            <tbody>
              {shown.map((r) => (
                <>
                  <tr key={r.recordId} className="border-b border-ink-800 hover:bg-ink-850">
                    <td className="px-3 py-2 font-bold text-ink-100">{r.symbol}</td>
                    <td className="px-3 py-2"><Badge tone="brand">{r.marketType}</Badge></td>
                    <td className="px-3 py-2 text-right font-mono">${fmtPrice(r.price)}</td>
                    <td className="px-3 py-2 text-right"><Pct value={r.timeframeChangePercent ?? null} /></td>
                    <td className="px-3 py-2 text-right"><Pct value={r.priceChangePercent} /></td>
                    {metricCell(kind, r)}
                    <td className="px-3 py-2 text-right font-mono text-ink-400">{fmtUsd(r.volumeUsd)}</td>
                    <td className="px-3 py-2">
                      <div className="flex gap-1">
                        <button onClick={() => setExpanded(expanded === r.recordId ? null : r.recordId)} className="rounded bg-ink-800 px-2 py-1 text-xs hover:bg-ink-700">{expanded === r.recordId ? 'Hide' : 'Why?'}</button>
                        <button onClick={() => setChartSymbol(r.recordId)} className="rounded bg-ink-800 px-2 py-1 text-xs hover:bg-ink-700">📈</button>
                      </div>
                    </td>
                  </tr>
                  {expanded === r.recordId && (
                    <tr key={`${r.recordId}-why`} className="border-b border-ink-800 bg-ink-850">
                      <td colSpan={9} className="px-3 py-2">
                        <ul className="list-inside list-disc text-xs leading-relaxed text-ink-300">
                          {r.reasons.map((x, i) => <li key={i}>{x}</li>)}
                          <li className="text-ink-500">Detected at {new Date(r.detectedAt).toLocaleString('en-GB')} · {r.timeframe} candles · incomplete candle excluded from averages/levels</li>
                        </ul>
                      </td>
                    </tr>
                  )}
                </>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
