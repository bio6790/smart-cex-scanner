import { getKlines, jsonError, parseMarket } from '@/lib/server';
import { TIMEFRAMES } from '@/lib/types';
import type { Timeframe } from '@/lib/types';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const market = parseMarket(searchParams.get('market'));
  const symbol = searchParams.get('symbol');
  const interval = searchParams.get('interval') as Timeframe | null;
  const limit = Math.min(1000, Math.max(10, Number(searchParams.get('limit') ?? 200) || 200));
  if (!market || !symbol || !interval || !TIMEFRAMES.includes(interval)) {
    return jsonError('market, symbol and a valid interval are required', 400);
  }
  try {
    const data = await getKlines(market, symbol, interval, limit);
    return Response.json({ market, symbol, interval, count: data.length, data });
  } catch (err) {
    return jsonError(err instanceof Error ? err.message : 'Binance request failed');
  }
}
