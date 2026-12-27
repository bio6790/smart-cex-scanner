'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { useAppStore } from '@/lib/store';
import ScreenerTable from '@/components/ScreenerTable';
import TopMovers from '@/components/TopMovers';
import ScanPanel from '@/components/ScanPanel';
import { Badge, PageHeader, StatCard, Pct } from '@/components/ui';
import { fmtPrice } from '@/lib/format';

const PANELS = [
  { id: 'screener', label: 'Main Screener' },
  { id: 'gainers', label: 'Top Gainers' },
  { id: 'losers', label: 'Top Losers' },
  { id: 'volume-spike', label: 'Volume Spike' },
  { id: 'early-pump', label: 'Early Pump' },
  { id: 'early-dump', label: 'Early Dump' },
  { id: 'breakout', label: 'Breakout' },
  { id: 'momentum', label: 'Momentum / Smart Signal' },
  { id: 'open-interest', label: 'Open Interest' },
  { id: 'funding', label: 'Funding Rate' },
  { id: 'watchlist', label: 'Watchlist' },
  { id: 'alerts', label: 'Recent Alerts' },
];

function PanelTitle({ children, href }: { children: React.ReactNode; href?: string }) {
  return (
    <div className="mb-2 flex items-center justify-between">
      <h2 className="text-base font-bold text-ink-100">{children}</h2>
      {href && <Link href={href} className="text-xs font-semibold text-brand hover:underline">Open →</Link>}
    </div>
  );
}

export default function DashboardPage() {
  const markets = useAppStore((s) => s.markets);
  const visiblePanels = useAppStore((s) => s.visiblePanels);
  const setVisiblePanels = useAppStore((s) => s.setVisiblePanels);
  const watchlists = useAppStore((s) => s.watchlists);
  const alertEvents = useAppStore((s) => s.alertEvents);
  const setChartSymbol = useAppStore((s) => s.setChartSymbol);
  const [showPanelSettings, setShowPanelSettings] = useState(false);

  const stats = useMemo(() => {
    const all = Object.values(markets);
    return {
      total: all.length,
      gainers: all.filter((r) => r.priceChangePercent > 0).length,
      losers: all.filter((r) => r.priceChangePercent < 0).length,
      volume: all.reduce((acc, r) => acc + (r.volumeUsd ?? 0), 0),
    };
  }, [markets]);

  const has = (id: string) => visiblePanels.includes(id);
  const toggle = (id: string) =>
    setVisiblePanels(has(id) ? visiblePanels.filter((x) => x !== id) : [...visiblePanels, id]);

  const watchRows = (watchlists[0]?.symbols ?? []).map((id) => markets[id]).filter(Boolean);

  return (
    <div>
      <PageHeader
        title="Dashboard"
        subtitle="Live Binance Spot + USDⓈ-M + COIN-M intelligence. Every number comes from real Binance public data — nothing is simulated."
        actions={
          <button onClick={() => setShowPanelSettings((v) => !v)} className="rounded bg-ink-800 px-3 py-2 text-xs font-semibold text-ink-300 hover:bg-ink-700">
            ▦ Customize panels
          </button>
        }
      />

      {showPanelSettings && (
        <div className="mb-4 rounded-lg border border-ink-700 bg-ink-900 p-3">
          <div className="mb-2 text-xs font-semibold text-ink-300">Show / hide dashboard panels (saved automatically)</div>
          <div className="flex flex-wrap gap-1.5">
            {PANELS.map((p) => (
              <button key={p.id} onClick={() => toggle(p.id)} className={`rounded px-2.5 py-1.5 text-xs font-semibold ${has(p.id) ? 'bg-brand text-ink-950' : 'bg-ink-800 text-ink-500'}`}>
                {p.label}
              </button>
            ))}
          </div>
        </div>
      )}

      <div className="mb-4 grid grid-cols-2 gap-3 xl:grid-cols-4">
        <StatCard label="Instruments tracked" value={stats.total.toLocaleString()} sub="Spot + USDⓈ-M + COIN-M" />
        <StatCard label="Advancers (24h)" value={stats.gainers.toLocaleString()} tone="up" sub="positive rolling 24h change" />
        <StatCard label="Decliners (24h)" value={stats.losers.toLocaleString()} tone="down" sub="negative rolling 24h change" />
        <StatCard label="24h USD volume (tracked)" value={`$${(stats.volume / 1e9).toFixed(1)}B`} sub="sum of USD-equivalent quote volume" />
      </div>

      <div className="grid gap-6">
        {has('screener') && (
          <section>
            <PanelTitle href="/screener">Main Screener</PanelTitle>
            <ScreenerTable />
          </section>
        )}

        {has('gainers') && (
          <section>
            <PanelTitle href="/gainers">Top Gainers (rolling 24h)</PanelTitle>
            <TopMovers direction="gainers" limit={10} />
          </section>
        )}

        {has('losers') && (
          <section>
            <PanelTitle href="/losers">Top Losers (rolling 24h)</PanelTitle>
            <TopMovers direction="losers" limit={10} />
          </section>
        )}

        {has('volume-spike') && (
          <section>
            <PanelTitle href="/volume-spike">Volume Spike Detector</PanelTitle>
            <ScanPanel kind="volume-spike" compact />
          </section>
        )}

        {has('early-pump') && (
          <section>
            <PanelTitle href="/early-pump">Early Pump — potential early bullish activity</PanelTitle>
            <ScanPanel kind="early-pump" compact />
          </section>
        )}

        {has('early-dump') && (
          <section>
            <PanelTitle href="/early-dump">Early Dump — potential early bearish activity</PanelTitle>
            <ScanPanel kind="early-dump" compact />
          </section>
        )}

        {has('breakout') && (
          <section>
            <PanelTitle href="/breakout">Breakout Scanner</PanelTitle>
            <ScanPanel kind="breakout" compact />
          </section>
        )}

        {has('momentum') && (
          <section>
            <PanelTitle href="/momentum">Momentum & Smart Signal Score</PanelTitle>
            <p className="mb-2 text-xs text-ink-500">Scores are analytical rankings (0–100), not probabilities of profit. Open a row and press “Why?” to see the exact reasons.</p>
            <ScanPanel kind="smart" compact />
          </section>
        )}

        {(has('open-interest') || has('funding')) && (
          <section className="grid gap-4 md:grid-cols-2">
            {has('open-interest') && (
              <div className="rounded-lg border border-ink-700 bg-ink-900 p-4">
                <PanelTitle href="/open-interest">Open Interest Monitor</PanelTitle>
                <p className="text-sm leading-relaxed text-ink-400">Track live OI, OI change and the four price/OI regimes for any USDⓈ-M or COIN-M contract.</p>
                <Link href="/open-interest" className="mt-3 inline-block rounded bg-brand px-4 py-2 text-sm font-bold text-ink-950">🧲 Open OI Monitor</Link>
              </div>
            )}
            {has('funding') && (
              <div className="rounded-lg border border-ink-700 bg-ink-900 p-4">
                <PanelTitle href="/funding">Funding Rate Monitor</PanelTitle>
                <p className="text-sm leading-relaxed text-ink-400">Highest/lowest funding, mark vs index premium and next funding times for all futures contracts.</p>
                <Link href="/funding" className="mt-3 inline-block rounded bg-brand px-4 py-2 text-sm font-bold text-ink-950">💱 Open Funding Monitor</Link>
              </div>
            )}
          </section>
        )}

        {has('watchlist') && (
          <section>
            <PanelTitle href="/watchlists">Watchlist — {watchlists[0]?.name ?? 'Main'}</PanelTitle>
            {watchRows.length === 0 ? (
              <div className="rounded-lg border border-ink-700 bg-ink-900 p-4 text-sm text-ink-400">
                Empty. Press the ★ button on any screener row to add a symbol here. <Link className="text-brand hover:underline" href="/screener">Go to Screener</Link>
              </div>
            ) : (
              <div className="overflow-hidden rounded-lg border border-ink-700 bg-ink-900">
                <table className="w-full text-sm">
                  <tbody>
                    {watchRows.map((r) => (
                      <tr key={r.id} className="border-b border-ink-800 hover:bg-ink-850">
                        <td className="px-3 py-2 font-bold text-ink-100">{r.symbol} <Badge tone="brand">{r.marketType}</Badge></td>
                        <td className="px-3 py-2 text-right font-mono">${fmtPrice(r.price)}</td>
                        <td className="px-3 py-2 text-right"><Pct value={r.priceChangePercent} /></td>
                        <td className="px-3 py-2 text-right"><button onClick={() => setChartSymbol(r.id)} className="rounded bg-ink-800 px-2 py-1 text-xs">📈</button></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        )}

        {has('alerts') && (
          <section>
            <PanelTitle href="/alerts">Recent Alerts</PanelTitle>
            {alertEvents.length === 0 ? (
              <div className="rounded-lg border border-ink-700 bg-ink-900 p-4 text-sm text-ink-400">No alerts triggered yet. <Link className="text-brand hover:underline" href="/alerts">Create your first alert</Link></div>
            ) : (
              <ul className="space-y-2">
                {alertEvents.slice(0, 5).map((e) => (
                  <li key={e.id} className="rounded-lg border border-ink-700 bg-ink-900 px-3 py-2 text-sm text-ink-300">
                    <span className="mr-2 text-2xs text-ink-500">{new Date(e.triggeredAt).toLocaleString('en-GB')}</span>{e.message}
                  </li>
                ))}
              </ul>
            )}
          </section>
        )}
      </div>
    </div>
  );
}
