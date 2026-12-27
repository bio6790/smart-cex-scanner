'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { createChart } from 'lightweight-charts';
import type { IChartApi, UTCTimestamp } from 'lightweight-charts';
import { useAppStore } from '@/lib/store';
import { atr, bollinger, ema, macd, rsi, vwap } from '@/lib/indicators';
import { fmtPrice } from '@/lib/format';
import { Badge, TimeframeSelect } from './ui';
import type { Kline, MarketType, Timeframe } from '@/lib/types';

const MARKET_PARAM: Record<MarketType, string> = { SPOT: 'spot', 'USDT-M': 'usdtm', 'COIN-M': 'coinm' };

export default function ChartModal() {
  const chartSymbol = useAppStore((s) => s.chartSymbol);
  const setChartSymbol = useAppStore((s) => s.setChartSymbol);
  const timeframe = useAppStore((s) => s.timeframe);
  const setTimeframe = useAppStore((s) => s.setTimeframe);
  const markets = useAppStore((s) => s.markets);

  const mainRef = useRef<HTMLDivElement>(null);
  const rsiRef = useRef<HTMLDivElement>(null);
  const macdRef = useRef<HTMLDivElement>(null);
  const chartsRef = useRef<IChartApi[]>([]);

  const [klines, setKlines] = useState<Kline[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [show, setShow] = useState({ ema: true, bollinger: false, vwap: false, rsi: true, macd: false, volume: true });

  const record = chartSymbol ? markets[chartSymbol] : undefined;

  useEffect(() => {
    if (!chartSymbol || !record) return;
    let cancelled = false;
    setLoading(true);
    setError(null);
    const param = MARKET_PARAM[record.marketType];
    fetch(`/api/klines?market=${param}&symbol=${encodeURIComponent(record.symbol)}&interval=${timeframe}&limit=300`)
      .then(async (r) => {
        const j = await r.json();
        if (!r.ok) throw new Error(j.error ?? 'Failed to load candles');
        return j.data as Kline[];
      })
      .then((data) => { if (!cancelled) setKlines(data); })
      .catch((e) => { if (!cancelled) setError(e instanceof Error ? e.message : 'Chart load failed'); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chartSymbol, timeframe, record?.symbol, record?.marketType]);

  const stats = useMemo(() => {
    if (!klines.length) return null;
    const closes = klines.map((k) => k.close);
    const r = rsi(closes);
    const a = atr(klines);
    return { rsi: r[r.length - 1], atr: a[a.length - 1], vwap: vwap(klines) };
  }, [klines]);

  useEffect(() => {
    if (!chartSymbol || klines.length === 0 || !mainRef.current) return;
    chartsRef.current.forEach((c) => c.remove());
    chartsRef.current = [];
    const isDark = true;
    const baseOpts = {
      layout: { background: { color: isDark ? '#12161c' : '#ffffff' }, textColor: isDark ? '#b6bfcb' : '#333' },
      grid: { vertLines: { color: 'rgba(120,140,160,0.12)' }, horzLines: { color: 'rgba(120,140,160,0.12)' } },
      width: mainRef.current.clientWidth,
      timeScale: { timeVisible: true, secondsVisible: false },
    } as const;

    const chart = createChart(mainRef.current, { ...baseOpts, height: 360 });
    chartsRef.current.push(chart);
    const candle = chart.addCandlestickSeries({ upColor: '#16c784', downColor: '#ea3943', borderVisible: false, wickUpColor: '#16c784', wickDownColor: '#ea3943' });
    candle.setData(klines.map((k) => ({ time: (k.openTime / 1000) as UTCTimestamp, open: k.open, high: k.high, low: k.low, close: k.close })));

    if (show.volume) {
      const vol = chart.addHistogramSeries({ priceScaleId: 'vol', priceFormat: { type: 'volume' } });
      chart.priceScale('vol').applyOptions({ scaleMargins: { top: 0.82, bottom: 0 } });
      vol.setData(klines.map((k) => ({ time: (k.openTime / 1000) as UTCTimestamp, value: k.volume, color: k.close >= k.open ? 'rgba(22,199,132,0.5)' : 'rgba(234,57,67,0.5)' })));
    }

    const closes = klines.map((k) => k.close);
    const toLine = (vals: number[]) => vals.map((v, i) => ({ time: (klines[i].openTime / 1000) as UTCTimestamp, value: v })).filter((p) => Number.isFinite(p.value));
    if (show.ema) {
      const e20 = chart.addLineSeries({ color: '#f0b90b', lineWidth: 1 }); e20.setData(toLine(ema(closes, 20)));
      const e50 = chart.addLineSeries({ color: '#3b82f6', lineWidth: 1 }); e50.setData(toLine(ema(closes, 50)));
    }
    if (show.bollinger) {
      const b = bollinger(closes);
      const bu = chart.addLineSeries({ color: 'rgba(168,85,247,0.7)', lineWidth: 1 }); bu.setData(toLine(b.upper));
      const bl = chart.addLineSeries({ color: 'rgba(168,85,247,0.7)', lineWidth: 1 }); bl.setData(toLine(b.lower));
    }
    if (show.vwap && stats?.vwap !== null && stats?.vwap !== undefined) {
      const vw = chart.addLineSeries({ color: '#f97316', lineWidth: 1, lineStyle: 2 });
      vw.setData(klines.map((k) => ({ time: (k.openTime / 1000) as UTCTimestamp, value: stats.vwap as number })));
    }
    chart.timeScale().fitContent();

    if (show.rsi && rsiRef.current) {
      const rc = createChart(rsiRef.current, { ...baseOpts, height: 110 });
      chartsRef.current.push(rc);
      const rs = rc.addLineSeries({ color: '#a855f7', lineWidth: 1 });
      rs.setData(toLine(rsi(closes)));
      rc.timeScale().fitContent();
    }
    if (show.macd && macdRef.current) {
      const mc = createChart(macdRef.current, { ...baseOpts, height: 110 });
      chartsRef.current.push(mc);
      const m = macd(closes);
      const ms = mc.addLineSeries({ color: '#3b82f6', lineWidth: 1 }); ms.setData(toLine(m.macd));
      const ss = mc.addLineSeries({ color: '#f97316', lineWidth: 1 }); ss.setData(toLine(m.signal));
      const hs = mc.addHistogramSeries({ priceScaleId: '' });
      hs.setData(klines.map((k, i) => ({ time: (k.openTime / 1000) as UTCTimestamp, value: m.histogram[i], color: m.histogram[i] >= 0 ? 'rgba(22,199,132,0.6)' : 'rgba(234,57,67,0.6)' })));
      mc.timeScale().fitContent();
    }

    const onResize = () => {
      chartsRef.current.forEach((c) => { try { c.resize(mainRef.current?.clientWidth ?? 600, c.chartElement().clientHeight || 200); } catch { /* noop */ } });
    };
    window.addEventListener('resize', onResize);
    return () => { window.removeEventListener('resize', onResize); chartsRef.current.forEach((c) => c.remove()); chartsRef.current = []; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [klines, show, chartSymbol]);

  if (!chartSymbol) return null;

  const toggle = (key: keyof typeof show) => setShow((s) => ({ ...s, [key]: !s[key] }));
  const ToggleBtn = ({ k, label }: { k: keyof typeof show; label: string }) => (
    <button onClick={() => toggle(k)} className={`rounded px-2 py-1 text-xs font-semibold ${show[k] ? 'bg-brand text-ink-950' : 'bg-ink-800 text-ink-400'}`}>{label}</button>
  );

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-3" onClick={() => setChartSymbol(null)}>
      <div className="max-h-[92vh] w-full max-w-5xl overflow-y-auto rounded-xl border border-ink-700 bg-ink-900 p-4" onClick={(e) => e.stopPropagation()}>
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <h2 className="text-lg font-black text-ink-100">{record ? `${record.baseAsset}/${record.quoteAsset}` : chartSymbol}</h2>
            {record && <Badge tone="brand">{record.marketType}</Badge>}
            {record && <span className="font-mono text-sm text-ink-300">{fmtPrice(record.price)}</span>}
          </div>
          <button onClick={() => setChartSymbol(null)} className="rounded bg-ink-800 px-3 py-1.5 text-sm hover:bg-ink-700">✕ Close</button>
        </div>

        <div className="mb-3 flex flex-wrap items-center gap-2">
          <TimeframeSelect value={timeframe} onChange={(t: Timeframe) => setTimeframe(t)} />
          <span className="mx-1 text-ink-600">|</span>
          <ToggleBtn k="ema" label="EMA 20/50" />
          <ToggleBtn k="bollinger" label="Bollinger" />
          <ToggleBtn k="vwap" label="VWAP" />
          <ToggleBtn k="volume" label="Volume" />
          <ToggleBtn k="rsi" label="RSI" />
          <ToggleBtn k="macd" label="MACD" />
        </div>

        {loading && <p className="py-10 text-center text-sm text-ink-500">Loading real Binance candles…</p>}
        {error && <p className="rounded border border-down/40 bg-down/10 px-3 py-2 text-sm text-down">⚠ {error}</p>}
        {!loading && !error && (
          <>
            <div ref={mainRef} className="w-full" />
            {show.rsi && <div ref={rsiRef} className="mt-1 w-full" />}
            {show.macd && <div ref={macdRef} className="mt-1 w-full" />}
            {stats && (
              <div className="mt-3 flex flex-wrap gap-4 text-xs text-ink-400">
                <span>RSI(14): <strong className="text-ink-100">{Number.isFinite(stats.rsi) ? stats.rsi.toFixed(1) : '—'}</strong></span>
                <span>ATR(14): <strong className="text-ink-100">{Number.isFinite(stats.atr) ? fmtPrice(stats.atr) : '—'}</strong></span>
                <span>VWAP (session window): <strong className="text-ink-100">{stats.vwap ? fmtPrice(stats.vwap) : '—'}</strong></span>
                <span className="text-ink-500">Candles: Binance {record?.marketType} · {timeframe} · last candle is still forming</span>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
