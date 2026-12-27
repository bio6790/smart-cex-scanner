# SMART CEX SCANNER

**Discover Opportunities Before the Crowd**

A professional, real-time Binance market-intelligence platform: live screener,
volume-spike / early-pump / early-dump / breakout / momentum detection, Smart
Signal scoring, Open Interest and Funding Rate monitors, watchlists, alerts and
Lightweight-Charts — for **Binance Spot + USDⓈ-M Futures + COIN-M Futures**.

> Public market data only. No API keys, no trading permissions, no order placement.
> Every price/volume/funding/OI value comes from official Binance public REST/WebSocket
> endpoints. Nothing is simulated, and stale data is never shown as LIVE.

---

## Features

| Area | What you get |
|---|---|
| **Live engine** | One `!miniTicker@arr` WebSocket per market (Spot / USDⓈ-M / COIN-M), exponential-backoff reconnect with host rotation, stale-data watchdog, REST snapshot reconciliation every 60s and after every reconnect. Honest `LIVE / DELAYED / DISCONNECTED / RECONNECTING` status per market in the header. |
| **CEX Screener** | Sortable/searchable table (price, 24h %, volume USD, high/low, funding, OI, updated), column show/hide, CSV export, SPOT / FUTURES / ALL modes. Spot, USDⓈ-M and COIN-M records are never merged — every row is labeled with its market type. |
| **Advanced filters** | Market mode & types, quote currency, price/change/volume/funding/OI ranges, positive/negative only, live search. Saved screeners (create/apply/duplicate/delete). |
| **Timeframe change** | The Change column follows the selected timeframe: pick `4h` and every list shows/ranks by the **current 4h candle change** (close vs candle open, live while forming) from Binance klines via `/api/timeframe-performance`. The rolling 24H change stays as a separate reference column/fallback label — the two are never mixed. Change filters and Positive/Negative toggles act on the timeframe basis. |
| **Detection scanners** | Volume Spike, Early Pump, Early Dump, Breakout, Momentum — computed server-side from real candles (top-N by USD volume, concurrency-capped, cached). Incomplete candles are excluded from averages/levels. Every row has a **“Why?”** expansion with the exact rules that fired. |
| **Smart Signal** | 0–100 bullish/bearish analytical scores (volume 25 · momentum 25 · EMA alignment 20 · breakout 15 · RSI 15) with per-factor reasons. Rankings, not probabilities. |
| **Futures analytics** | Funding Rate monitor (mark vs index premium, next funding time, annualized estimate; merges rates into the screener) and Open Interest monitor (live OI, history change, 5m sparkline, the four price/OI regimes with explanations). |
| **Charts** | Lightweight Charts candlesticks + volume with EMA 20/50, Bollinger Bands, VWAP, RSI and MACD sub-charts, 12 timeframes (1m–1W). Open from any row (📈). |
| **Personalization** | Multiple watchlists (notes, reorder, live prices), alert engine (price/change/volume/funding conditions evaluated on real ticks every 2s, browser notifications, one-shot or recurring), customizable dashboard panels, dark/light themes, guest mode with local persistence. |

## Quick start

```bash
npm install
npm run dev        # http://localhost:3000
```

No environment variables are required for public market data.

## Scripts

```bash
npm run dev          # development server
npm run build        # production build (Next.js standalone output)
npm run start        # run the production build
npm run typecheck    # TypeScript check
npm test             # Vitest unit tests (indicators, filters, formatting, Binance normalization)
```

## API routes (backend services)

The browser never talks to Binance directly for analytical endpoints — Next.js
API routes proxy, cache (5–30s TTLs) and rate-limit Binance requests:

| Route | Purpose |
|---|---|
| `GET /api/tickers?market=spot\|usdtm\|coinm` | Normalized 24h tickers for one market |
| `GET /api/klines?market=&symbol=&interval=&limit=` | Candles (1m,3m,5m,15m,30m,1h,2h,4h,6h,12h,1D,1W) |
| `GET /api/funding?market=usdtm\|coinm` | All premiumIndex rows (funding, mark, index) |
| `GET /api/open-interest?market=&symbol=&history=1` | Live OI (+5m history; history failure never breaks the live value) |
| `GET /api/timeframe-performance?interval=4h&market=all&perMarket=400` (or `&symbols=SPOT:BTCUSDT,USDT-M:ETHUSDT`) | Current-candle change % per instrument for the selected timeframe — powers the dynamic `{TF} Change %` column and Top Gainers/Losers ranking |
| `GET /api/scan?kind=volume-spike\|breakout\|momentum\|early-pump\|early-dump\|smart&interval=&lookback=&minMultiplier=&minQuoteVolumeUsd=&topN=&market=` | Detection pipeline: tickers → top-N by USD volume → klines → indicators → ranked results with reasons |

## Binance integration notes

- **Hosts tried in order** (first reachable wins, geo-restriction bodies detected):
  - Spot REST: `data-api.binance.vision/api/v3` → `www.binance.com/api/v3` → `api.binance.com/api/v3`
  - USDⓈ-M REST: `www.binance.com/fapi/v1` → `fapi.binance.com/fapi/v1`
  - COIN-M REST: `www.binance.com/dapi/v1` → `dapi.binance.com/dapi/v1`
  - WebSocket: `data-stream.binance.vision` (Spot), `fstream.binance.com` (USDⓈ-M), `dstream.binance.com` (COIN-M), with fallback rotation on reconnect.
- **Open Interest** has no public WebSocket stream, so it is polled via REST with caching (30s in the UI).
- `volumeUsd` is only populated when the quote asset is a USD stablecoin; BTC/ETH/fiat-quoted volumes stay in their native quote units and are labeled as such. Unknown quote suffixes are labeled `—`, never guessed.
- USDT-M OI is in base-asset contracts; COIN-M OI is in USD contracts. Units are shown in the UI.

## Architecture

```
src/lib/binance.ts     REST client, host fallback, ticker/kline normalization (pure, tested)
src/lib/ws.ts          WebSocket manager: reconnect/backoff, stale watchdog, dedup
src/lib/indicators.ts  SMA/EMA/RSI/MACD/ATR/Bollinger/Donchian/VWAP/ROC/ADX +
                       volume-spike, breakout, momentum, OI regimes, Smart Score, early signals
src/lib/store.ts       Zustand store (live ticks in memory; user data persisted locally)
src/lib/filter.ts      Screener filter/sort engine
src/lib/server.ts      Server cache + concurrency-limited Binance proxy helpers
src/app/api/*          tickers / klines / funding / open-interest / scan endpoints
src/components/*       Sidebar, Header (live status), FilterPanel, ScreenerTable,
                       ScanPanel (scanners), FundingPanel, OpenInterestPanel, ChartModal
prisma/schema.prisma   PostgreSQL models: User, UserSettings, SavedScreener, ScreenerFilters,
                       Watchlist, WatchlistSymbols, Alert, AlertHistory, DashboardLayout, IndicatorProfile
```

Live ticks are kept in memory (Zustand) — PostgreSQL stores only user data and
history, never every tick. In the default guest deployment, user data persists
in `localStorage`. To enable multi-device accounts, run the bundled
PostgreSQL/Redis stack and wire auth to the Prisma models:

```bash
docker compose up -d          # app + Postgres 16 + Redis 7
# DATABASE_URL / REDIS_URL are preconfigured in docker-compose.yml
npx prisma migrate dev        # after adding @prisma/client (see .env.example)
```

## Deployment

### Vercel
1. Push this repository to GitHub.
2. Vercel → *Add New Project* → import the repo (framework preset: **Next.js**).
3. No environment variables are required. Optional: `NEXT_PUBLIC_APP_URL`.

### Docker
```bash
docker build -t smart-cex-scanner .
docker run -p 3000:3000 smart-cex-scanner
# or the full stack: docker compose up -d
```

### Environment
See [`.env.example`](.env.example). Public data needs **no** secrets — do not
add Binance API keys (the app never trades).

## Data accuracy & limitations

- Signals are analytical rankings based on public data — not financial advice and not predictions.
- Funding rates show crowded positioning; they do not predict direction.
- Early Pump/Dump labels describe *potential* early bullish/bearish activity.
- If Binance is unreachable from your region/server, statuses show DISCONNECTED/RECONNECTING and the UI shows errors instead of fake data. The REST host fallback (Vision/`www.binance.com`) covers most restricted networks.
- Long/Short ratio statistics are not included in this version (they require additional futures-data endpoints and polling weight); OI + funding + price/volume confirmation covers the positioning view.

## License

MIT — see `LICENSE` if present, otherwise treat as MIT for this delivery.
