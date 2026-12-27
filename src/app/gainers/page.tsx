'use client';
import TopMovers from '@/components/TopMovers';
import { PageHeader } from '@/components/ui';
export default function Page() {
  return (<div><PageHeader title="Top Gainers" subtitle="Highest rolling 24-hour percentage gainers across Spot, USDⓈ-M and COIN-M. This is a 24h ticker ranking — for candle-timeframe momentum use the Momentum Scanner." /><TopMovers direction="gainers" limit={100} /></div>);
}
