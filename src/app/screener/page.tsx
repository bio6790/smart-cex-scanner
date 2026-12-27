'use client';
import FilterPanel from '@/components/FilterPanel';
import ScreenerTable from '@/components/ScreenerTable';
import { PageHeader, TimeframeSelect } from '@/components/ui';
import { useAppStore } from '@/lib/store';
import { timeframeLabel } from '@/lib/format';
export default function Page() {
  const timeframe = useAppStore((s) => s.timeframe);
  const setTimeframe = useAppStore((s) => s.setTimeframe);
  return (
    <div>
      <PageHeader title="CEX Screener" subtitle="All Binance markets in one live table. The timeframe below drives the dynamic Change column, change filters, charts and scanners together — e.g. select 4h to see each symbol's current 4h candle change. Spot, USDⓈ-M and COIN-M are always labeled separately." />
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <span className="text-xs font-semibold text-ink-400">Timeframe (drives {timeframeLabel(timeframe)} Change, filters, charts & scanners):</span>
        <TimeframeSelect value={timeframe} onChange={setTimeframe} />
      </div>
      <FilterPanel />
      <ScreenerTable />
    </div>
  );
}
