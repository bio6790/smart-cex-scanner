'use client';
import FilterPanel from '@/components/FilterPanel';
import ScreenerTable from '@/components/ScreenerTable';
import { PageHeader, TimeframeSelect } from '@/components/ui';
import { useAppStore } from '@/lib/store';
export default function Page() {
  const timeframe = useAppStore((s) => s.timeframe);
  const setTimeframe = useAppStore((s) => s.setTimeframe);
  return (
    <div>
      <PageHeader title="CEX Screener" subtitle="All Binance markets in one live table. Use filters, sorting, column visibility and CSV export. Spot, USDⓈ-M and COIN-M are always labeled separately." />
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <span className="text-xs font-semibold text-ink-400">Signal timeframe (charts & scanners):</span>
        <TimeframeSelect value={timeframe} onChange={setTimeframe} />
      </div>
      <FilterPanel />
      <ScreenerTable />
    </div>
  );
}
