'use client';
import ScanPanel from '@/components/ScanPanel';
import { PageHeader, StatCard } from '@/components/ui';
export default function Page() {
  return (
    <div>
      <PageHeader title="Smart Signal Engine" subtitle="0–100 analytical ranking from volume expansion, momentum, EMA alignment, confirmed breakouts and RSI. 0–39 weak · 40–59 moderate · 60–79 strong · 80–100 very strong. Scores are rankings, not probabilities of profit." />
      <div className="mb-4 grid grid-cols-2 gap-3 xl:grid-cols-4">
        <StatCard label="Volume expansion" value="25 pts" sub="current candle vs 20 completed candles" />
        <StatCard label="Momentum trend" value="25 pts" sub="EMA votes + MACD histogram + RSI" />
        <StatCard label="EMA alignment" value="20 pts" sub="EMA20 vs EMA50 structure" />
        <StatCard label="Breakout + RSI" value="30 pts" sub="15 close-confirmed breakout · 15 RSI zone" />
      </div>
      <ScanPanel kind="smart" />
    </div>
  );
}
