'use client';
import ScanPanel from '@/components/ScanPanel';
import { PageHeader } from '@/components/ui';
export default function Page() {
  return (<div><PageHeader title="Early Dump Detector" subtitle="Potential early bearish activity: expanding volume, accelerating negative momentum, RSI weakness and support breakdowns. Press “Why?” on any row for the exact rules that fired." /><ScanPanel kind="early-dump" /></div>);
}
