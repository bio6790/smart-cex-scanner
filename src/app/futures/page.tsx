'use client';
import FilterPanel from '@/components/FilterPanel';
import ScreenerTable from '@/components/ScreenerTable';
import { PageHeader } from '@/components/ui';
export default function Page() {
  return (<div><PageHeader title="Futures Scanner" subtitle="Binance USDⓈ-M and COIN-M contracts only. Funding and Open Interest columns populate from the Funding / Open Interest monitors." /><FilterPanel /><ScreenerTable preset={{ marketMode: 'FUTURES' }} /></div>);
}
