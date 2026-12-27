'use client';

import { useEffect, useRef } from 'react';
import { useAppStore } from '@/lib/store';

function conditionMet(condition: string, price: number, change: number, volumeUsd: number | null, funding: number | null, threshold: number): boolean {
  switch (condition) {
    case 'price_above': return price > threshold;
    case 'price_below': return price < threshold;
    case 'change_above': return change > threshold;
    case 'change_below': return change < threshold;
    case 'volume_above': return volumeUsd !== null && volumeUsd > threshold;
    case 'funding_above': return funding !== null && funding * 100 > threshold;
    case 'funding_below': return funding !== null && funding * 100 < threshold;
    default: return false;
  }
}

/** Boots the live data engine and runs the alert engine against real ticks. */
export default function Providers({ children }: { children: React.ReactNode }) {
  const init = useAppStore((s) => s.init);
  const theme = useAppStore((s) => s.theme);
  const checking = useRef(false);

  useEffect(() => {
    init();
    document.documentElement.classList.toggle('dark', useAppStore.getState().theme === 'dark');
  }, [init]);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
  }, [theme]);

  // Alert engine: evaluates enabled rules against the latest real market state.
  useEffect(() => {
    const timer = setInterval(() => {
      if (checking.current) return;
      checking.current = true;
      try {
        const s = useAppStore.getState();
        for (const rule of s.alerts) {
          if (!rule.enabled) continue;
          const rec = s.markets[rule.recordId];
          if (!rec) continue;
          const hit = conditionMet(rule.condition, rec.price, rec.priceChangePercent, rec.volumeUsd, rec.fundingRate, rule.threshold);
          if (!hit) continue;
          if (!rule.recurring && rule.lastTriggeredAt) continue; // fire once unless recurring
          const message = `${rec.symbol} (${rec.marketType}) condition met: ${rule.condition.replace(/_/g, ' ')} ${rule.threshold} — price ${rec.price}, change ${rec.priceChangePercent.toFixed(2)}%`;
          s.pushAlertEvent({ id: `ev-${Date.now()}-${rule.id}`, recordId: rule.recordId, message, triggeredAt: Date.now(), read: false });
          s.markAlertTriggered(rule.id);
          if (!rule.recurring) s.toggleAlert(rule.id);
          if ('Notification' in window && Notification.permission === 'granted') {
            try { new Notification('SMART CEX SCANNER', { body: message }); } catch { /* noop */ }
          }
        }
      } finally {
        checking.current = false;
      }
    }, 2000);
    return () => clearInterval(timer);
  }, []);

  return <>{children}</>;
}
