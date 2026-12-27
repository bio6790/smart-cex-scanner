'use client';
import ScanPanel from '@/components/ScanPanel';
import { PageHeader } from '@/components/ui';
export default function Page() {
  return (<div><PageHeader title="Early Pump Detector" subtitle="Potential early bullish activity: expanding volume, accelerating positive momentum, RSI entering a bullish zone and confirmed breakouts. This does not predict future pumps — press “Why?” on any row for the exact rules that fired." /><ScanPanel kind="early-pump" /></div>);
}
