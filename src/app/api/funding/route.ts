import { getFunding, jsonError, parseMarket } from '@/lib/server';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const market = parseMarket(searchParams.get('market'));
  if (market !== 'USDT-M' && market !== 'COIN-M') {
    return jsonError('market must be usdtm or coinm', 400);
  }
  try {
    const data = await getFunding(market);
    return Response.json({ market, count: data.length, fetchedAt: Date.now(), data });
  } catch (err) {
    return jsonError(err instanceof Error ? err.message : 'Binance request failed');
  }
}
