'use client';
import TopMovers from '@/components/TopMovers';
import { PageHeader } from '@/components/ui';
export default function Page() {
  return (<div><PageHeader title="Top Losers" subtitle="Ranked by the current candle change of the selected timeframe (most negative first) across Spot, USDⓈ-M and COIN-M. Change the timeframe above the list — ranking and values update to that candle. The rolling 24h change is shown separately for reference." /><TopMovers direction="losers" limit={100} /></div>);
}
