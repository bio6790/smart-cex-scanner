'use client';

import type { ReactNode } from 'react';
import { TIMEFRAMES } from '@/lib/types';
import type { Timeframe } from '@/lib/types';

export function Badge({ children, tone = 'neutral' }: { children: ReactNode; tone?: 'neutral' | 'up' | 'down' | 'brand' | 'warn' }) {
  const tones: Record<string, string> = {
    neutral: 'bg-ink-700 text-ink-300',
    up: 'bg-up/15 text-up',
    down: 'bg-down/15 text-down',
    brand: 'bg-brand/15 text-brand',
    warn: 'bg-amber-500/15 text-amber-400',
  };
  return <span className={`inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-2xs font-semibold ${tones[tone]}`}>{children}</span>;
}

export function Pct({ value, digits = 2 }: { value: number | null | undefined; digits?: number }) {
  if (value === null || value === undefined || !Number.isFinite(value)) return <span className="text-ink-500">—</span>;
  const cls = value > 0 ? 'text-up' : value < 0 ? 'text-down' : 'text-ink-400';
  const sign = value > 0 ? '+' : '';
  return <span className={`font-mono ${cls}`}>{sign}{value.toFixed(digits)}%</span>;
}

export function StatCard({ label, value, sub, tone }: { label: string; value: ReactNode; sub?: ReactNode; tone?: 'up' | 'down' | 'neutral' }) {
  return (
    <div className="rounded-lg border border-ink-700 bg-ink-900 p-3">
      <div className="text-2xs uppercase tracking-wider text-ink-500">{label}</div>
      <div className={`mt-1 text-lg font-bold ${tone === 'up' ? 'text-up' : tone === 'down' ? 'text-down' : 'text-ink-100'}`}>{value}</div>
      {sub && <div className="mt-0.5 text-2xs text-ink-500">{sub}</div>}
    </div>
  );
}

export function LoadingState({ label = 'Loading market data…' }: { label?: string }) {
  return (
    <div className="flex flex-col items-center justify-center gap-3 py-16 text-ink-500">
      <div className="h-8 w-8 animate-spin rounded-full border-2 border-ink-700 border-t-brand" />
      <p className="text-sm">{label}</p>
    </div>
  );
}

export function EmptyState({ title, hint }: { title: string; hint?: string }) {
  return (
    <div className="flex flex-col items-center justify-center gap-2 py-16 text-center">
      <div className="text-3xl">🔍</div>
      <p className="font-semibold text-ink-300">{title}</p>
      {hint && <p className="max-w-md text-sm text-ink-500">{hint}</p>}
    </div>
  );
}

export function TimeframeSelect({ value, onChange }: { value: Timeframe; onChange: (t: Timeframe) => void }) {
  return (
    <div className="flex flex-wrap gap-1">
      {TIMEFRAMES.map((t) => (
        <button
          key={t}
          onClick={() => onChange(t)}
          className={`rounded px-2 py-1 text-xs font-semibold transition-colors ${
            t === value ? 'bg-brand text-ink-950' : 'bg-ink-800 text-ink-400 hover:bg-ink-700 hover:text-ink-200'
          }`}
        >
          {t}
        </button>
      ))}
    </div>
  );
}

export function PageHeader({ title, subtitle, actions }: { title: string; subtitle?: string; actions?: ReactNode }) {
  return (
    <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
      <div>
        <h1 className="text-xl font-bold text-ink-100">{title}</h1>
        {subtitle && <p className="mt-0.5 max-w-2xl text-sm text-ink-500">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

export function inputCls() {
  return 'w-full rounded border border-ink-700 bg-ink-800 px-2 py-1.5 text-sm text-ink-100 placeholder:text-ink-500 focus:border-brand focus:outline-none';
}

export function labelCls() {
  return 'mb-1 block text-2xs font-semibold uppercase tracking-wider text-ink-500';
}
