'use client';

import { useMemo } from 'react';
import { useAppStore } from '@/lib/store';
import { fmtPrice, fmtUsd } from '@/lib/format';
import { Badge, EmptyState, LoadingState, Pct } from './ui';

export default function TopMovers({ direction, limit = 30 }: { direction: 'gainers' | 'losers'; limit?: number }) {
  const markets = useAppStore((s) => s.markets);
  const setChartSymbol = useAppStore((s) => s.setChartSymbol);

  const rows = useMemo(() => {
    const all = Object.values(markets);
    const sorted = [...all].sort((a, b) =>
      direction === 'gainers' ? b.priceChangePercent - a.priceChangePercent : a.priceChangePercent - b.priceChangePercent,
    );
    return sorted.slice(0, limit);
  }, [markets, direction, limit]);

  if (Object.keys(markets).length === 0) return <LoadingState label="Connecting to Binance…" />;
  if (rows.length === 0) return <EmptyState title="No data" />;

  return (
    <div className="overflow-hidden rounded-lg border border-ink-700 bg-ink-900">
      <div className="overflow-x-auto">
        <table className="w-full min-w-[720px] text-sm">
          <thead>
            <tr className="border-b border-ink-700 text-left text-2xs uppercase tracking-wider text-ink-500">
              <th className="px-3 py-2">#</th>
              <th className="px-3 py-2">Symbol</th>
              <th className="px-3 py-2">Market</th>
              <th className="px-3 py-2 text-right">Price</th>
              <th className="px-3 py-2 text-right">24h change</th>
              <th className="px-3 py-2 text-right">Volume USD</th>
              <th className="px-3 py-2 text-right">High / Low</th>
              <th className="px-3 py-2" />
            </tr>
          </thead>
          <tbody>
            {rows.map((r, i) => (
              <tr key={r.id} className="border-b border-ink-800 hover:bg-ink-850">
                <td className="px-3 py-2 text-ink-500">{i + 1}</td>
                <td className="px-3 py-2 font-bold text-ink-100">{r.baseAsset}<span className="font-normal text-ink-500">/{r.quoteAsset}</span></td>
                <td className="px-3 py-2"><Badge tone={r.marketType === 'SPOT' ? 'neutral' : 'brand'}>{r.marketType}</Badge></td>
                <td className="px-3 py-2 text-right font-mono">${fmtPrice(r.price)}</td>
                <td className="px-3 py-2 text-right"><Pct value={r.priceChangePercent} /></td>
                <td className="px-3 py-2 text-right font-mono text-ink-300">{fmtUsd(r.volumeUsd)}</td>
                <td className="px-3 py-2 text-right font-mono text-2xs"><span className="text-up">{fmtPrice(r.high24h)}</span> / <span className="text-down">{fmtPrice(r.low24h)}</span></td>
                <td className="px-3 py-2"><button onClick={() => setChartSymbol(r.id)} className="rounded bg-ink-800 px-2 py-1 text-xs hover:bg-ink-700">📈</button></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
