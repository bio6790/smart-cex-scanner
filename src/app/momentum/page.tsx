'use client';
import Link from 'next/link';
import ScanPanel from '@/components/ScanPanel';
import { PageHeader } from '@/components/ui';
export default function Page() {
  return (<div><PageHeader title="Momentum Scanner" subtitle="RSI, EMA 9/20/50/200, MACD histogram, ROC(10), ATR and ADX computed from real candles. Trend alignment and acceleration are shown per symbol." actions={<Link href="/smart-signal" className="rounded bg-brand px-3 py-2 text-xs font-bold text-ink-950">Open Smart Signal Score →</Link>} /><ScanPanel kind="momentum" /></div>);
}
