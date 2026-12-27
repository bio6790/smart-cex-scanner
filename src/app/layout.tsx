import type { Metadata } from 'next';
import './globals.css';
import Sidebar from '@/components/Sidebar';
import Providers from '@/components/Providers';
import ClientShell from '@/components/ClientShell';
import ChartModal from '@/components/ChartModal';

export const metadata: Metadata = {
  title: 'SMART CEX SCANNER — Discover Opportunities Before the Crowd',
  description:
    'Professional real-time Binance market intelligence: Spot, USDⓈ-M and COIN-M screener, volume spikes, early pump/dump, breakouts, momentum, open interest and funding rate monitors. Public data only — no trading, no API keys.',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className="dark">
      <body>
        <Providers>
          <Sidebar />
          <ClientShell>{children}</ClientShell>
          <ChartModal />
        </Providers>
      </body>
    </html>
  );
}
