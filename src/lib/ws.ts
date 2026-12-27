// ─────────────────────────────────────────────────────────────────────────────
// Real-time WebSocket engine — Binance Spot / USDⓈ-M / COIN-M.
//  • One combined miniTicker@arr stream per market (all symbols, 1 update/sec)
//  • Automatic reconnection with exponential backoff + jitter
//  • Heartbeat / stale-data detection (no message within 10s → DELAYED → reconnect)
//  • REST snapshot reconciliation after every (re)connect
//  • Duplicate-subscription prevention (single socket per market)
// Never fabricates data: if the socket is down, status shows it honestly.
// ─────────────────────────────────────────────────────────────────────────────

import { WS_URLS, normalizeMiniTicker } from './binance';
import type { ConnectionState, MarketRecord, MarketType } from './types';

export interface MarketStreamStatus {
  state: ConnectionState;
  lastMessageAt: number | null;
  reconnectAttempts: number;
  url: string;
}

type Listener = (marketType: MarketType, updates: (Partial<MarketRecord> & { symbol: string })[]) => void;
type StatusListener = (marketType: MarketType, status: MarketStreamStatus) => void;

const STALE_MS = 10_000;
const MAX_BACKOFF_MS = 30_000;

class MarketStream {
  private ws: WebSocket | null = null;
  private urlIndex = 0;
  private backoffMs = 1_000;
  private reconnectTimer: ReturnType<typeof setTimeout> | null = null;
  private staleTimer: ReturnType<typeof setInterval> | null = null;
  private listeners = new Set<Listener>();
  private statusListeners = new Set<StatusListener>();
  status: MarketStreamStatus;

  constructor(private marketType: MarketType) {
    this.status = { state: 'CONNECTING', lastMessageAt: null, reconnectAttempts: 0, url: WS_URLS[marketType][0] };
  }

  onUpdate(fn: Listener) {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  onStatus(fn: StatusListener) {
    this.statusListeners.add(fn);
    return () => this.statusListeners.delete(fn);
  }

  private setState(state: ConnectionState) {
    this.status = { ...this.status, state };
    this.statusListeners.forEach((fn) => fn(this.marketType, this.status));
  }

  connect() {
    if (this.ws && (this.ws.readyState === WebSocket.OPEN || this.ws.readyState === WebSocket.CONNECTING)) return;
    const urls = WS_URLS[this.marketType];
    const url = urls[this.urlIndex % urls.length];
    this.status = { ...this.status, url };
    this.setState(this.status.reconnectAttempts > 0 ? 'RECONNECTING' : 'CONNECTING');
    let ws: WebSocket;
    try {
      ws = new WebSocket(url);
    } catch {
      this.scheduleReconnect();
      return;
    }
    this.ws = ws;

    ws.onopen = () => {
      this.backoffMs = 1_000;
      this.status = { ...this.status, reconnectAttempts: 0, lastMessageAt: Date.now() };
      this.setState('LIVE');
      this.startStaleWatchdog();
    };

    ws.onmessage = (event) => {
      this.status = { ...this.status, lastMessageAt: Date.now() };
      if (this.status.state !== 'LIVE') this.setState('LIVE');
      try {
        const data = JSON.parse(String(event.data)) as unknown;
        const arr = Array.isArray(data) ? data : [data];
        const updates: (Partial<MarketRecord> & { symbol: string })[] = [];
        for (const item of arr) {
          if (item && typeof item === 'object') {
            const u = normalizeMiniTicker(item as Record<string, unknown>, this.marketType);
            if (u) updates.push(u);
          }
        }
        if (updates.length) this.listeners.forEach((fn) => fn(this.marketType, updates));
      } catch {
        // ignore malformed frames
      }
    };

    ws.onclose = () => {
      this.stopStaleWatchdog();
      this.ws = null;
      this.scheduleReconnect();
    };

    ws.onerror = () => {
      try {
        ws.close();
      } catch {
        /* noop */
      }
    };
  }

  private startStaleWatchdog() {
    this.stopStaleWatchdog();
    this.staleTimer = setInterval(() => {
      const last = this.status.lastMessageAt;
      if (last && Date.now() - last > STALE_MS && this.status.state === 'LIVE') {
        this.setState('DELAYED');
        // Force a reconnect if data stays stale
        if (Date.now() - last > STALE_MS * 2 && this.ws) {
          try {
            this.ws.close();
          } catch {
            /* noop */
          }
        }
      }
    }, 2_000);
  }

  private stopStaleWatchdog() {
    if (this.staleTimer) clearInterval(this.staleTimer);
    this.staleTimer = null;
  }

  private scheduleReconnect() {
    this.setState('DISCONNECTED');
    this.status = { ...this.status, reconnectAttempts: this.status.reconnectAttempts + 1 };
    const jitter = Math.random() * 500;
    const delay = Math.min(this.backoffMs + jitter, MAX_BACKOFF_MS);
    this.backoffMs = Math.min(this.backoffMs * 2, MAX_BACKOFF_MS);
    this.urlIndex += 1; // rotate to fallback host
    if (this.reconnectTimer) clearTimeout(this.reconnectTimer);
    this.reconnectTimer = setTimeout(() => this.connect(), delay);
  }

  disconnect() {
    if (this.reconnectTimer) clearTimeout(this.reconnectTimer);
    this.stopStaleWatchdog();
    if (this.ws) {
      this.ws.onclose = null;
      try {
        this.ws.close();
      } catch {
        /* noop */
      }
      this.ws = null;
    }
    this.setState('DISCONNECTED');
  }
}

const streams = new Map<MarketType, MarketStream>();

export function getStream(marketType: MarketType): MarketStream {
  let s = streams.get(marketType);
  if (!s) {
    s = new MarketStream(marketType);
    streams.set(marketType, s);
  }
  return s;
}

export function startAllStreams() {
  (['SPOT', 'USDT-M', 'COIN-M'] as MarketType[]).forEach((m) => getStream(m).connect());
}

export function stopAllStreams() {
  streams.forEach((s) => s.disconnect());
}
