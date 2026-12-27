'use client';
import { useMemo, useState } from 'react';
import { useAppStore } from '@/lib/store';
import { fmtPrice } from '@/lib/format';
import { Badge, EmptyState, PageHeader, inputCls, labelCls } from '@/components/ui';
import type { AlertCondition } from '@/lib/types';

const CONDITIONS: { value: AlertCondition; label: string }[] = [
  { value: 'price_above', label: 'Price crosses above' },
  { value: 'price_below', label: 'Price crosses below' },
  { value: 'change_above', label: '24h change % above' },
  { value: 'change_below', label: '24h change % below' },
  { value: 'volume_above', label: '24h volume USD above' },
  { value: 'funding_above', label: 'Funding rate % above' },
  { value: 'funding_below', label: 'Funding rate % below' },
];

export default function Page() {
  const markets = useAppStore((s) => s.markets);
  const alerts = useAppStore((s) => s.alerts);
  const events = useAppStore((s) => s.alertEvents);
  const addAlert = useAppStore((s) => s.addAlert);
  const toggleAlert = useAppStore((s) => s.toggleAlert);
  const deleteAlert = useAppStore((s) => s.deleteAlert);
  const markEventsRead = useAppStore((s) => s.markEventsRead);

  const symbols = useMemo(() => Object.values(markets).sort((a, b) => (b.volumeUsd ?? 0) - (a.volumeUsd ?? 0)).slice(0, 200), [markets]);
  const [recordId, setRecordId] = useState('');
  const [condition, setCondition] = useState<AlertCondition>('price_above');
  const [threshold, setThreshold] = useState('');
  const [recurring, setRecurring] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  const selected = recordId || symbols[0]?.id || '';
  const rec = markets[selected];

  const create = () => {
    const t = Number(threshold);
    if (!selected) { setMsg('Live market data is not loaded yet — wait for connection, then pick a symbol.'); return; }
    if (!Number.isFinite(t)) { setMsg('Enter a numeric threshold.'); return; }
    addAlert({ recordId: selected, condition, threshold: t, enabled: true, recurring });
    setMsg(`Alert created for ${rec?.symbol ?? selected} (${rec?.marketType ?? ''}). It will fire on real live ticks.`);
    setThreshold('');
  };

  const enableNotifications = async () => {
    if (!('Notification' in window)) { setMsg('Browser notifications are not supported here.'); return; }
    const p = await Notification.requestPermission();
    setMsg(p === 'granted' ? 'Browser notifications enabled.' : `Notification permission: ${p}`);
  };

  return (
    <div>
      <PageHeader title="Alerts" subtitle="Real-time alert engine evaluated against live Binance ticks every 2 seconds. One-shot alerts fire once and auto-disable; recurring alerts keep firing while enabled. Funding alerts need rates loaded from the Funding monitor." actions={<button onClick={() => void enableNotifications()} className="rounded bg-ink-800 px-3 py-2 text-xs font-semibold text-ink-300 hover:bg-ink-700">🔔 Enable browser notifications</button>} />

      <div className="mb-4 grid gap-3 rounded-lg border border-ink-700 bg-ink-900 p-3 md:grid-cols-4">
        <div>
          <label className={labelCls()}>Instrument</label>
          <select className={inputCls()} value={selected} onChange={(e) => setRecordId(e.target.value)}>
            {symbols.map((r) => <option key={r.id} value={r.id}>{r.symbol} · {r.marketType} · ${fmtPrice(r.price)}</option>)}
          </select>
        </div>
        <div>
          <label className={labelCls()}>Condition</label>
          <select className={inputCls()} value={condition} onChange={(e) => setCondition(e.target.value as AlertCondition)}>
            {CONDITIONS.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}
          </select>
        </div>
        <div>
          <label className={labelCls()}>Threshold {condition.startsWith('funding') ? '(%)' : condition.includes('volume') ? '(USD)' : ''}</label>
          <input className={inputCls()} value={threshold} onChange={(e) => setThreshold(e.target.value)} placeholder={rec ? `Current price ${fmtPrice(rec.price)}` : 'e.g. 65000'} inputMode="decimal" />
        </div>
        <div className="flex items-end gap-2 pb-0.5">
          <button onClick={create} className="rounded bg-brand px-4 py-2 text-sm font-bold text-ink-950 hover:bg-brand-light">Create alert</button>
          <label className="flex items-center gap-1.5 text-xs text-ink-400"><input type="checkbox" checked={recurring} onChange={(e) => setRecurring(e.target.checked)} /> Recurring</label>
        </div>
        {msg && <p className="text-xs text-brand md:col-span-4">{msg}</p>}
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <section>
          <h2 className="mb-2 text-base font-bold text-ink-100">Active rules ({alerts.length})</h2>
          {alerts.length === 0 ? (
            <EmptyState title="No alerts yet" hint="Pick an instrument above (e.g. BTCUSDT Spot above 65000) and create your first alert. It evaluates against real live prices — never simulated data." />
          ) : (
            <ul className="space-y-2">
              {alerts.map((a) => {
                const r = markets[a.recordId];
                return (
                  <li key={a.id} className="rounded-lg border border-ink-700 bg-ink-900 px-3 py-2.5 text-sm">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-semibold text-ink-100">{r ? `${r.symbol} · ${r.marketType}` : a.recordId}</span>
                      <Badge tone={a.enabled ? 'up' : 'neutral'}>{a.enabled ? 'Enabled' : 'Paused'}</Badge>
                    </div>
                    <div className="mt-1 text-xs text-ink-400">
                      {CONDITIONS.find((c) => c.value === a.condition)?.label} <strong className="text-ink-200">{a.threshold}</strong>
                      {a.recurring ? ' · recurring' : ' · fires once'}
                      {r && <> · now ${fmtPrice(r.price)} ({r.priceChangePercent.toFixed(2)}%)</>}
                      {a.lastTriggeredAt && <span className="text-brand"> · last fired {new Date(a.lastTriggeredAt).toLocaleString('en-GB')}</span>}
                    </div>
                    <div className="mt-2 flex gap-1.5">
                      <button onClick={() => toggleAlert(a.id)} className="rounded bg-ink-800 px-2.5 py-1 text-xs font-semibold text-ink-300">{a.enabled ? 'Pause' : 'Resume'}</button>
                      <button onClick={() => deleteAlert(a.id)} className="rounded bg-down/15 px-2.5 py-1 text-xs font-semibold text-down">Delete</button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        <section>
          <div className="mb-2 flex items-center justify-between">
            <h2 className="text-base font-bold text-ink-100">Alert history</h2>
            <button onClick={markEventsRead} className="rounded bg-ink-800 px-2.5 py-1 text-xs font-semibold text-ink-300">Mark all read</button>
          </div>
          {events.length === 0 ? (
            <EmptyState title="No triggered alerts" hint="When a condition is met by real market data, the event appears here (and as a browser notification if enabled)." />
          ) : (
            <ul className="space-y-2">
              {events.map((e) => (
                <li key={e.id} className={`rounded-lg border px-3 py-2.5 text-sm ${e.read ? 'border-ink-700 bg-ink-900 text-ink-400' : 'border-brand/50 bg-brand/5 text-ink-200'}`}>
                  <div className="text-2xs text-ink-500">{new Date(e.triggeredAt).toLocaleString('en-GB')}</div>
                  {e.message}
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
