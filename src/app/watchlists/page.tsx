'use client';
import { useState } from 'react';
import { useAppStore } from '@/lib/store';
import { fmtPrice } from '@/lib/format';
import { Badge, PageHeader, Pct, inputCls } from '@/components/ui';

export default function Page() {
  const watchlists = useAppStore((s) => s.watchlists);
  const markets = useAppStore((s) => s.markets);
  const addWatchlist = useAppStore((s) => s.addWatchlist);
  const renameWatchlist = useAppStore((s) => s.renameWatchlist);
  const deleteWatchlist = useAppStore((s) => s.deleteWatchlist);
  const toggleWatchSymbol = useAppStore((s) => s.toggleWatchSymbol);
  const setWatchNote = useAppStore((s) => s.setWatchNote);
  const moveWatchSymbol = useAppStore((s) => s.moveWatchSymbol);
  const setChartSymbol = useAppStore((s) => s.setChartSymbol);
  const [name, setName] = useState('');
  const [activeId, setActiveId] = useState<string | null>(null);

  const active = watchlists.find((w) => w.id === activeId) ?? watchlists[0];

  return (
    <div>
      <PageHeader title="Watchlists" subtitle="Multiple live watchlists. The same base asset in Spot, USDⓈ-M and COIN-M stays as separate instruments — they are never merged." />
      <div className="mb-4 flex flex-wrap gap-2">
        <input className="w-56" style={{}} value={name} onChange={(e) => setName(e.target.value)} placeholder="New watchlist name" onKeyDown={(e) => { if (e.key === 'Enter' && name.trim()) { addWatchlist(name.trim()); setName(''); } }} />
        <button onClick={() => { if (name.trim()) { addWatchlist(name.trim()); setName(''); } }} className="rounded bg-brand px-3 py-2 text-xs font-bold text-ink-950">+ Create watchlist</button>
        <span className="text-xs text-ink-500 self-center">Tip: add symbols with the ★ button on any screener row.</span>
      </div>
      <div className="mb-4 flex flex-wrap gap-1.5">
        {watchlists.map((w) => (
          <button key={w.id} onClick={() => setActiveId(w.id)} className={`rounded px-3 py-1.5 text-xs font-semibold ${active?.id === w.id ? 'bg-brand text-ink-950' : 'bg-ink-800 text-ink-400'}`}>
            {w.name} ({w.symbols.length})
          </button>
        ))}
      </div>

      {active && (
        <div className="rounded-lg border border-ink-700 bg-ink-900 p-3">
          <div className="mb-3 flex flex-wrap items-center gap-2">
            <input className={`${inputCls()} w-56`} value={active.name} onChange={(e) => renameWatchlist(active.id, e.target.value)} aria-label="Watchlist name" />
            {watchlists.length > 1 && (
              <button onClick={() => deleteWatchlist(active.id)} className="rounded bg-down/15 px-3 py-2 text-xs font-semibold text-down">Delete watchlist</button>
            )}
          </div>
          {active.symbols.length === 0 ? (
            <p className="py-8 text-center text-sm text-ink-500">This watchlist is empty. Open the Screener and press ★ on any row.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[760px] text-sm">
                <thead><tr className="border-b border-ink-700 text-left text-2xs uppercase tracking-wider text-ink-500">
                  <th className="px-3 py-2">Symbol</th><th className="px-3 py-2 text-right">Price</th><th className="px-3 py-2 text-right">24h %</th><th className="px-3 py-2">Note</th><th className="px-3 py-2" />
                </tr></thead>
                <tbody>
                  {active.symbols.map((id, idx) => {
                    const r = markets[id];
                    if (!r) return (
                      <tr key={id} className="border-b border-ink-800">
                        <td className="px-3 py-2 text-ink-400">{id} <span className="text-2xs">(waiting for live data…)</span></td>
                        <td colSpan={4} className="px-3 py-2 text-right"><button onClick={() => toggleWatchSymbol(active.id, id)} className="rounded bg-ink-800 px-2 py-1 text-xs text-down">Remove</button></td>
                      </tr>
                    );
                    return (
                      <tr key={id} className="border-b border-ink-800 hover:bg-ink-850">
                        <td className="px-3 py-2 font-bold text-ink-100">{r.baseAsset}/{r.quoteAsset} <Badge tone="brand">{r.marketType}</Badge></td>
                        <td className="px-3 py-2 text-right font-mono">${fmtPrice(r.price)}</td>
                        <td className="px-3 py-2 text-right"><Pct value={r.priceChangePercent} /></td>
                        <td className="px-3 py-2"><input className="w-full min-w-[160px] rounded border border-ink-700 bg-ink-800 px-2 py-1 text-xs" value={active.notes[id] ?? ''} placeholder="Add a note…" onChange={(e) => setWatchNote(active.id, id, e.target.value)} /></td>
                        <td className="px-3 py-2">
                          <div className="flex gap-1">
                            <button className="rounded bg-ink-800 px-2 py-1 text-xs" onClick={() => moveWatchSymbol(active.id, id, -1)} disabled={idx === 0}>▲</button>
                            <button className="rounded bg-ink-800 px-2 py-1 text-xs" onClick={() => moveWatchSymbol(active.id, id, 1)} disabled={idx === active.symbols.length - 1}>▼</button>
                            <button className="rounded bg-ink-800 px-2 py-1 text-xs" onClick={() => setChartSymbol(id)}>📈</button>
                            <button className="rounded bg-ink-800 px-2 py-1 text-xs text-down" onClick={() => toggleWatchSymbol(active.id, id)}>Remove</button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
