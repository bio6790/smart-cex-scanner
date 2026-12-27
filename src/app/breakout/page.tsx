'use client';
import ScanPanel from '@/components/ScanPanel';
import { PageHeader } from '@/components/ui';
export default function Page() {
  return (<div><PageHeader title="Breakout Scanner" subtitle="Donchian-style breakouts above the highest high of the lookback window (completed candles). Rows distinguish intrabar breakouts from candle-close confirmed breakouts and show the resistance level." /><ScanPanel kind="breakout" /></div>);
}
