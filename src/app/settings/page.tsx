'use client';
import { useAppStore } from '@/lib/store';
import { PageHeader, StatCard, TimeframeSelect } from '@/components/ui';

const PANEL_LABELS: Record<string, string> = {
  screener: 'Main Screener', gainers: 'Top Gainers', losers: 'Top Losers', 'volume-spike': 'Volume Spike', 'early-pump': 'Early Pump', 'early-dump': 'Early Dump', breakout: 'Breakout', momentum: 'Momentum / Smart Signal', 'open-interest': 'Open Interest', funding: 'Funding', watchlist: 'Watchlist', alerts: 'Recent Alerts',
};

export default function Page() {
  const theme = useAppStore((s) => s.theme);
  const setTheme = useAppStore((s) => s.setTheme);
  const collapsed = useAppStore((s) => s.sidebarCollapsed);
  const toggleSidebar = useAppStore((s) => s.toggleSidebar);
  const timeframe = useAppStore((s) => s.timeframe);
  const setTimeframe = useAppStore((s) => s.setTimeframe);
  const visiblePanels = useAppStore((s) => s.visiblePanels);
  const setVisiblePanels = useAppStore((s) => s.setVisiblePanels);
  const statuses = useAppStore((s) => s.statuses);
  const lastSnapshotAt = useAppStore((s) => s.lastSnapshotAt);

  const clearLocalData = () => {
    if (window.confirm('Clear saved filters, watchlists, alerts and screeners stored in this browser?')) {
      localStorage.removeItem('smart-cex-scanner');
      window.location.reload();
    }
  };

  return (
    <div>
      <PageHeader title="Settings" subtitle="Preferences persist in your browser (guest mode). With the optional PostgreSQL stack they sync per-user — see README. No account or API key is required for public market data." />
      <div className="grid gap-4 md:grid-cols-2">
        <div className="rounded-lg border border-ink-700 bg-ink-900 p-4">
          <h2 className="mb-3 font-bold text-ink-100">Appearance</h2>
          <div className="flex gap-2">
            <button onClick={() => setTheme('dark')} className={`rounded px-4 py-2 text-sm font-semibold ${theme === 'dark' ? 'bg-brand text-ink-950' : 'bg-ink-800 text-ink-400'}`}>🌙 Dark</button>
            <button onClick={() => setTheme('light')} className={`rounded px-4 py-2 text-sm font-semibold ${theme === 'light' ? 'bg-brand text-ink-950' : 'bg-ink-800 text-ink-400'}`}>☀️ Light</button>
            <button onClick={toggleSidebar} className={`rounded px-4 py-2 text-sm font-semibold ${collapsed ? 'bg-brand text-ink-950' : 'bg-ink-800 text-ink-400'}`}>Sidebar {collapsed ? 'collapsed' : 'expanded'}</button>
          </div>
          <h2 className="mb-2 mt-5 font-bold text-ink-100">Timeframe (list change, charts & scanners)</h2>
          <TimeframeSelect value={timeframe} onChange={setTimeframe} />
          <p className="mt-2 text-xs text-ink-500">Drives the dynamic “Change %” column and Top Gainers/Losers ranking (current candle of this timeframe, e.g. 4h), plus charts and all detection scanners. The rolling 24H change stays a separate reference column.</p>
        </div>

        <div className="rounded-lg border border-ink-700 bg-ink-900 p-4">
          <h2 className="mb-3 font-bold text-ink-100">Connection health</h2>
          <div className="space-y-1.5 text-sm">
            {(['SPOT', 'USDT-M', 'COIN-M'] as const).map((m) => (
              <div key={m} className="flex justify-between"><span className="text-ink-300">{m}</span><span className="font-mono text-xs">{statuses[m].state} · retries {statuses[m].reconnectAttempts}{statuses[m].lastMessageAt ? ` · last msg ${new Date(statuses[m].lastMessageAt).toLocaleTimeString('en-GB')}` : ''}</span></div>
            ))}
            <div className="flex justify-between pt-1"><span className="text-ink-300">Last REST snapshot</span><span className="font-mono text-xs">{lastSnapshotAt ? new Date(lastSnapshotAt).toLocaleString('en-GB') : '—'}</span></div>
          </div>
          <p className="mt-3 text-xs leading-relaxed text-ink-500">Data is marked LIVE only while fresh messages arrive. Stale streams show DELAYED / RECONNECTING honestly, with automatic REST reconciliation after reconnect.</p>
        </div>

        <div className="rounded-lg border border-ink-700 bg-ink-900 p-4 md:col-span-2">
          <h2 className="mb-2 font-bold text-ink-100">Dashboard panels</h2>
          <div className="flex flex-wrap gap-1.5">
            {Object.entries(PANEL_LABELS).map(([id, label]) => {
              const on = visiblePanels.includes(id);
              return <button key={id} onClick={() => setVisiblePanels(on ? visiblePanels.filter((x) => x !== id) : [...visiblePanels, id])} className={`rounded px-2.5 py-1.5 text-xs font-semibold ${on ? 'bg-brand text-ink-950' : 'bg-ink-800 text-ink-500'}`}>{label}</button>;
            })}
          </div>
        </div>
      </div>

      <div className="mt-4 grid gap-3 md:grid-cols-3">
        <StatCard label="Data source" value="Binance only" sub="Spot · USDⓈ-M · COIN-M public data" />
        <StatCard label="Credentials" value="None required" sub="No API keys, no trading permissions" />
        <StatCard label="Mode" value="Guest" sub="Preferences stored locally in browser" />
      </div>

      <div className="mt-4 rounded-lg border border-down/30 bg-down/5 p-4">
        <h2 className="font-bold text-ink-100">Danger zone</h2>
        <p className="mt-1 text-sm text-ink-400">Removes locally stored filters, watchlists, alerts and saved screeners from this browser.</p>
        <button onClick={clearLocalData} className="mt-3 rounded bg-down px-4 py-2 text-sm font-bold text-white">Clear local data</button>
      </div>
    </div>
  );
}
