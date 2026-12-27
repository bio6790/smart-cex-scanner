'use client';
import OpenInterestPanel from '@/components/OpenInterestPanel';
import { PageHeader } from '@/components/ui';
export default function Page() {
  return (<div><PageHeader title="Open Interest Monitor" subtitle="Real Binance Open Interest via REST (polled, cached — OI is not streamed over public WebSocket). Includes OI history change and the four price/OI regime interpretations. USDT-M OI is in base-asset contracts; COIN-M OI is in USD contracts." /><OpenInterestPanel /></div>);
}
