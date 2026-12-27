'use client';
import TopMovers from '@/components/TopMovers';
import { PageHeader } from '@/components/ui';
export default function Page() {
  return (<div><PageHeader title="Top Losers" subtitle="Largest rolling 24-hour percentage losers across Spot, USDⓈ-M and COIN-M." /><TopMovers direction="losers" limit={100} /></div>);
}
