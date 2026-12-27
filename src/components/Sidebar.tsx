'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useAppStore } from '@/lib/store';

const NAV = [
  { href: '/', label: 'Dashboard', icon: '▦' },
  { href: '/screener', label: 'CEX Screener', icon: '☰' },
  { href: '/spot', label: 'Spot Scanner', icon: '◉' },
  { href: '/futures', label: 'Futures Scanner', icon: '⬢' },
  { href: '/gainers', label: 'Top Gainers', icon: '↗' },
  { href: '/losers', label: 'Top Losers', icon: '↘' },
  { href: '/volume-spike', label: 'Volume Spike', icon: '📊' },
  { href: '/early-pump', label: 'Early Pump', icon: '🚀' },
  { href: '/early-dump', label: 'Early Dump', icon: '🪂' },
  { href: '/breakout', label: 'Breakout Scanner', icon: '💥' },
  { href: '/momentum', label: 'Momentum Scanner', icon: '⚡' },
  { href: '/open-interest', label: 'Open Interest', icon: '🧲' },
  { href: '/funding', label: 'Funding Rate', icon: '💱' },
  { href: '/smart-signal', label: 'Smart Signal', icon: '🧠' },
  { href: '/watchlists', label: 'Watchlists', icon: '★' },
  { href: '/saved-screeners', label: 'Saved Screeners', icon: '💾' },
  { href: '/alerts', label: 'Alerts', icon: '🔔' },
  { href: '/settings', label: 'Settings', icon: '⚙' },
];

export default function Sidebar() {
  const pathname = usePathname();
  const collapsed = useAppStore((s) => s.sidebarCollapsed);
  const toggle = useAppStore((s) => s.toggleSidebar);
  const unread = useAppStore((s) => s.alertEvents.filter((e) => !e.read).length);

  return (
    <aside
      className={`fixed inset-y-0 left-0 z-40 flex flex-col border-r border-ink-700 bg-ink-900 transition-all ${
        collapsed ? 'w-14' : 'w-56'
      }`}
    >
      <div className="flex items-center gap-2 border-b border-ink-700 px-3 py-3">
        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded bg-brand text-base font-black text-ink-950">S</div>
        {!collapsed && (
          <div className="min-w-0">
            <div className="truncate text-sm font-black tracking-tight text-ink-100">
              SMART <span className="text-brand">CEX</span> SCANNER
            </div>
            <div className="truncate text-2xs text-ink-500">Discover Opportunities Before the Crowd</div>
          </div>
        )}
      </div>

      <nav className="flex-1 overflow-y-auto py-2">
        {NAV.map((item) => {
          const active = item.href === '/' ? pathname === '/' : pathname.startsWith(item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              title={item.label}
              className={`relative mx-2 mb-0.5 flex items-center gap-2.5 rounded px-2.5 py-2 text-sm transition-colors ${
                active ? 'bg-brand/15 font-semibold text-brand' : 'text-ink-400 hover:bg-ink-800 hover:text-ink-100'
              }`}
            >
              <span className="w-5 shrink-0 text-center text-sm">{item.icon}</span>
              {!collapsed && <span className="truncate">{item.label}</span>}
              {item.href === '/alerts' && unread > 0 && (
                <span className="ml-auto rounded-full bg-down px-1.5 text-2xs font-bold text-white">{unread}</span>
              )}
            </Link>
          );
        })}
      </nav>

      <div className="border-t border-ink-700 p-2">
        {!collapsed && <div className="px-2 pb-2 text-2xs text-ink-500">Data: Binance public market data only. No trading, no API keys.</div>}
        <button
          onClick={toggle}
          className="w-full rounded bg-ink-800 py-1.5 text-xs text-ink-400 hover:bg-ink-700 hover:text-ink-100"
          title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
        >
          {collapsed ? '»' : '«'}
        </button>
      </div>
    </aside>
  );
}
