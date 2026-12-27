'use client';
import FundingPanel from '@/components/FundingPanel';
import { PageHeader } from '@/components/ui';
export default function Page() {
  return (<div><PageHeader title="Funding Rate Monitor" subtitle="Live funding rates, mark vs index premium and next funding times for USDⓈ-M and COIN-M. Extreme funding shows crowded positioning — it does not predict direction. Rates merge into the screener Funding column." /><FundingPanel /></div>);
}
