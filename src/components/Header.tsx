'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useAppStore, useOverallStatus } from '@/lib/store';
import { timeAgo } from '@/lib/format';
import type { ConnectionState, MarketType } from '@/lib/types';

const STATE_STYLE: Record<ConnectionState, string> = {
  LIVE: 'bg-up/15 text-up',
  DELAYED: 'bg-amber-500/15 text-amber-400',
  DISCONNECTED: 'bg-down/15 text-down',
  RECONNECTING: 'bg-amber-500/15 text-amber-400',
  CONNECTING: 'bg-ink-700 text-ink-400',
};

const STATE_DOT: Record<ConnectionState, string> = {
  LIVE: 'bg-up',
  DELAYED: 'bg-amber-400',
  DISCONNECTED: 'bg-down',
  RECONNECTING: 'bg-amber-400 animate-pulse',
  CONNECTING: 'bg-ink-500 animate-pulse',
};

function StatusPill({ market, state, lastMessageAt }: { market: MarketType; state: ConnectionState; lastMessageAt: number | null }) {
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full px-2 py-1 text-2xs font-bold ${STATE_STYLE[state]}`} title={lastMessageAt ? `Last message ${timeAgo(lastMessageAt)}` : 'No messages yet'}>
      <span className={`h-1.5 w-1.5 rounded-full ${STATE_DOT[state]}`} />
      {market} · {state}
    </span>
  );
}

export default function Header() {
  const statuses = useAppStore((s) => s.statuses);
  const overall = useOverallStatus();
  const theme = useAppStore((s) => s.theme);
  const setTheme = useAppStore((s) => s.setTheme);
  const filters = useAppStore((s) => s.filters);
  const setFilters = useAppStore((s) => s.setFilters);
  const unread = useAppStore((s) => s.alertEvents.filter((e) => !e.read).length);
  const [now, setNow] = useState(Date.now());

  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);

  const toggleFullscreen = () => {
    if (document.fullscreenElement) void document.exitFullscreen();
    else void document.documentElement.requestFullscreen();
  };

  return (
    <header className="sticky top-0 z-30 flex flex-wrap items-center gap-2 border-b border-ink-700 bg-ink-950/90 px-4 py-2 backdrop-blur">
      <div className="flex items-center gap-2">
        <span className={`rounded-full px-2.5 py-1 text-xs font-black ${STATE_STYLE[overall]}`}>{overall}</span>
        <StatusPill market="SPOT" state={statuses.SPOT.state} lastMessageAt={statuses.SPOT.lastMessageAt} />
        <StatusPill market="USDT-M" state={statuses['USDT-M'].state} lastMessageAt={statuses['USDT-M'].lastMessageAt} />
        <StatusPill market="COIN-M" state={statuses['COIN-M'].state} lastMessageAt={statuses['COIN-M'].lastMessageAt} />
      </div>

      <div className="min-w-[180px] flex-1">
        <input
          value={filters.search}
          onChange={(e) => setFilters({ search: e.target.value })}
          placeholder="Search symbol… (e.g. BTC, ETH, SOL)"
          className="w-full max-w-md rounded border border-ink-700 bg-ink-800 px-3 py-1.5 text-sm text-ink-100 placeholder:text-ink-500 focus:border-brand focus:outline-none"
        />
      </div>

      <div className="flex items-center gap-2">
        <span className="hidden font-mono text-2xs text-ink-500 md:block">{new Date(now).toLocaleTimeString('en-GB', { hour12: false })} UTC</span>
        <Link href="/alerts" className="relative rounded bg-ink-800 px-2.5 py-1.5 text-sm hover:bg-ink-700" title="Alerts">
          🔔
          {unread > 0 && <span className="absolute -right-1 -top-1 rounded-full bg-down px-1 text-2xs font-bold text-white">{unread}</span>}
        </Link>
        <button onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')} className="rounded bg-ink-800 px-2.5 py-1.5 text-sm hover:bg-ink-700" title="Toggle theme">
          {theme === 'dark' ? '☀️' : '🌙'}
        </button>
        <button onClick={toggleFullscreen} className="rounded bg-ink-800 px-2.5 py-1.5 text-sm hover:bg-ink-700" title="Full-screen dashboard">
          ⛶
        </button>
      </div>
    </header>
  );
}
