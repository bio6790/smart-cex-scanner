'use client';
import { useState } from 'react';
import Link from 'next/link';
import { useAppStore } from '@/lib/store';
import { countActiveFilters } from '@/lib/filter';
import { EmptyState, PageHeader, inputCls } from '@/components/ui';

export default function Page() {
  const saved = useAppStore((s) => s.savedScreeners);
  const saveScreener = useAppStore((s) => s.saveScreener);
  const applyScreener = useAppStore((s) => s.applyScreener);
  const deleteScreener = useAppStore((s) => s.deleteScreener);
  const duplicateScreener = useAppStore((s) => s.duplicateScreener);
  const [name, setName] = useState('');

  return (
    <div>
      <PageHeader title="Saved Screeners" subtitle="Your custom screener presets (filters + sort + timeframe). Configure filters on the Screener page, then save them here. Stored locally in guest mode; syncs to PostgreSQL when the optional DB stack is enabled (see README)." />
      <div className="mb-4 flex flex-wrap gap-2">
        <input className={`${inputCls()} w-64`} value={name} onChange={(e) => setName(e.target.value)} placeholder="Name for current screener settings" />
        <button onClick={() => { if (name.trim()) { saveScreener(name.trim()); setName(''); } }} className="rounded bg-brand px-4 py-2 text-xs font-bold text-ink-950">Save current filters</button>
        <Link href="/screener" className="rounded bg-ink-800 px-4 py-2 text-xs font-semibold text-ink-300">Open Screener to set filters →</Link>
      </div>
      {saved.length === 0 ? (
        <EmptyState title="No saved screeners yet" hint="Set up filters on the CEX Screener page, give them a name above, and save. Apply a saved screener anytime to restore its exact view." />
      ) : (
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {saved.map((sc) => (
            <div key={sc.id} className="rounded-lg border border-ink-700 bg-ink-900 p-3">
              <div className="font-bold text-ink-100">{sc.name}</div>
              <div className="mt-1 text-xs leading-relaxed text-ink-500">
                {countActiveFilters(sc.filters)} active filter(s) · mode {sc.filters.marketMode} · sort {sc.sortKey} {sc.sortDir} · timeframe {sc.timeframe}
                <br />Created {new Date(sc.createdAt).toLocaleString('en-GB')}
              </div>
              <div className="mt-3 flex flex-wrap gap-1.5">
                <button onClick={() => applyScreener(sc.id)} className="rounded bg-brand px-3 py-1.5 text-xs font-bold text-ink-950">Apply</button>
                <button onClick={() => duplicateScreener(sc.id)} className="rounded bg-ink-800 px-3 py-1.5 text-xs font-semibold text-ink-300">Duplicate</button>
                <button onClick={() => deleteScreener(sc.id)} className="rounded bg-down/15 px-3 py-1.5 text-xs font-semibold text-down">Delete</button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
