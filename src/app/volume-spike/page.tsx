'use client';
import ScanPanel from '@/components/ScanPanel';
import { PageHeader } from '@/components/ui';
export default function Page() {
  return (<div><PageHeader title="Volume Spike Detector" subtitle="Current candle volume vs the average of previous COMPLETED candles. Configure lookback, minimum multiplier and minimum USD volume, then scan." /><ScanPanel kind="volume-spike" /></div>);
}
