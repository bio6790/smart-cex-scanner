'use client';

import { useAppStore } from '@/lib/store';
import Header from './Header';

export default function ClientShell({ children }: { children: React.ReactNode }) {
  const collapsed = useAppStore((s) => s.sidebarCollapsed);
  return (
    <div style={{ paddingLeft: collapsed ? 56 : 224 }} className="min-h-screen transition-all">
      <Header />
      <main className="mx-auto max-w-[1600px] p-4">{children}</main>
      <footer className="border-t border-ink-800 px-4 py-3 text-center text-2xs text-ink-500">
        SMART CEX SCANNER · Binance public market data only · Signals are analytical rankings, not financial advice · No trading, no API keys
      </footer>
    </div>
  );
}
