'use client';
import FilterPanel from '@/components/FilterPanel';
import ScreenerTable from '@/components/ScreenerTable';
import { PageHeader } from '@/components/ui';
export default function Page() {
  return (<div><PageHeader title="Spot Scanner" subtitle="Binance Spot pairs only — real spot prices, volumes and 24h statistics." /><FilterPanel /><ScreenerTable preset={{ marketMode: 'SPOT' }} /></div>);
}
