import { getOpenInterest, getOpenInterestHistory, jsonError, parseMarket } from '@/lib/server';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const market = parseMarket(searchParams.get('market'));
  const symbol = searchParams.get('symbol');
  const history = searchParams.get('history') === '1';
  if (market !== 'USDT-M' && market !== 'COIN-M') {
    return jsonError('market must be usdtm or coinm', 400);
  }
  if (!symbol) return jsonError('symbol is required', 400);
  try {
    const current = await getOpenInterest(market, symbol);
    let hist: Awaited<ReturnType<typeof getOpenInterestHistory>> | null = null;
    let historyError: string | null = null;
    if (history) {
      try {
        hist = await getOpenInterestHistory(market, symbol);
      } catch (e) {
        // History is supplementary: never let it break the live OI value.
        historyError = e instanceof Error ? e.message : 'OI history unavailable';
      }
    }
    return Response.json({ market, symbol, current, history: hist, historyError });
  } catch (err) {
    return jsonError(err instanceof Error ? err.message : 'Binance request failed');
  }
}
