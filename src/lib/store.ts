// ─────────────────────────────────────────────────────────────────────────────
// Central application store (Zustand).
// Live market state lives in memory (never persisted tick-by-tick).
// User data (watchlists, alerts, saved screeners, preferences) persists to
// localStorage in guest mode — see README for the PostgreSQL/Prisma path.
// ─────────────────────────────────────────────────────────────────────────────

'use client';

import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import type {
  AlertEvent,
  AlertRule,
  MarketRecord,
  MarketType,
  SavedScreener,
  ScreenerFilters,
  SortKey,
  Timeframe,
  TimeframeChangePoint,
  Watchlist,
} from './types';
import { DEFAULT_FILTERS } from './types';
import { getStream, startAllStreams } from './ws';
import { fetchTickers } from './binance';
import type { ConnectionState } from './types';

export interface StreamStatus {
  state: ConnectionState;
  lastMessageAt: number | null;
  reconnectAttempts: number;
}

interface AppState {
  markets: Record<string, MarketRecord>;
  statuses: Record<MarketType, StreamStatus>;
  lastSnapshotAt: number | null;
  snapshotError: string | null;
  /** Current-candle change % per instrument for `tfPerformanceInterval` (selected timeframe). */
  tfPerformance: Record<string, TimeframeChangePoint>;
  tfPerformanceInterval: Timeframe | null;
  tfPerformanceFetchedAt: number | null;
  tfPerformanceLoading: boolean;
  tfPerformanceError: string | null;
  tfPerformanceCovered: number;
  filters: ScreenerFilters;
  sortKey: SortKey;
  sortDir: 'asc' | 'desc';
  timeframe: Timeframe;
  theme: 'dark' | 'light';
  sidebarCollapsed: boolean;
  watchlists: Watchlist[];
  alerts: AlertRule[];
  alertEvents: AlertEvent[];
  savedScreeners: SavedScreener[];
  visiblePanels: string[];
  chartSymbol: string | null; // market record id
  initialized: boolean;

  setFilters: (f: Partial<ScreenerFilters>) => void;
  resetFilters: () => void;
  setSort: (key: SortKey) => void;
  setTimeframe: (t: Timeframe) => void;
  setTheme: (t: 'dark' | 'light') => void;
  toggleSidebar: () => void;
  setChartSymbol: (id: string | null) => void;
  setVisiblePanels: (panels: string[]) => void;
  /** (Re)load current-candle change % for the selected timeframe (liquid universe). */
  loadTimeframePerformance: () => Promise<void>;
  /** Load current-candle change % for specific instruments (searched/visible rows, watchlists). */
  loadTimeframePerformanceFor: (recordIds: string[]) => Promise<void>;

  addWatchlist: (name: string) => void;
  renameWatchlist: (id: string, name: string) => void;
  deleteWatchlist: (id: string) => void;
  toggleWatchSymbol: (watchlistId: string, recordId: string) => void;
  setWatchNote: (watchlistId: string, recordId: string, note: string) => void;
  moveWatchSymbol: (watchlistId: string, recordId: string, dir: -1 | 1) => void;

  addAlert: (rule: Omit<AlertRule, 'id' | 'lastTriggeredAt' | 'createdAt'>) => void;
  toggleAlert: (id: string) => void;
  deleteAlert: (id: string) => void;
  markEventsRead: () => void;
  pushAlertEvent: (e: AlertEvent) => void;
  markAlertTriggered: (id: string) => void;

  saveScreener: (name: string) => void;
  applyScreener: (id: string) => void;
  deleteScreener: (id: string) => void;
  duplicateScreener: (id: string) => void;

  init: () => void;
}

const initialStatuses: Record<MarketType, StreamStatus> = {
  SPOT: { state: 'CONNECTING', lastMessageAt: null, reconnectAttempts: 0 },
  'USDT-M': { state: 'CONNECTING', lastMessageAt: null, reconnectAttempts: 0 },
  'COIN-M': { state: 'CONNECTING', lastMessageAt: null, reconnectAttempts: 0 },
};

const DEFAULT_PANELS = ['screener', 'gainers', 'losers', 'volume-spike', 'early-pump', 'early-dump', 'breakout', 'momentum', 'open-interest', 'funding', 'watchlist', 'alerts'];

let started = false;
let tfGenericInFlight: Promise<void> | null = null;
const tfForInFlight = new Map<string, Promise<void>>();

async function fetchTfPoints(url: string): Promise<TimeframeChangePoint[]> {
  const res = await fetch(url);
  const j = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(j.error ?? `Timeframe performance request failed (HTTP ${res.status})`);
  return (j.data ?? []) as TimeframeChangePoint[];
}

export const useAppStore = create<AppState>()(
  persist(
    (set, get) => ({
      markets: {},
      statuses: initialStatuses,
      lastSnapshotAt: null,
      snapshotError: null,
      tfPerformance: {},
      tfPerformanceInterval: null,
      tfPerformanceFetchedAt: null,
      tfPerformanceLoading: false,
      tfPerformanceError: null,
      tfPerformanceCovered: 0,
      filters: DEFAULT_FILTERS,
      sortKey: 'quoteVolume',
      sortDir: 'desc',
      timeframe: '15m',
      theme: 'dark',
      sidebarCollapsed: false,
      watchlists: [{ id: 'default', name: 'Main Watchlist', symbols: [], notes: {} }],
      alerts: [],
      alertEvents: [],
      savedScreeners: [],
      visiblePanels: DEFAULT_PANELS,
      chartSymbol: null,
      initialized: false,

      setFilters: (f) => set((s) => ({ filters: { ...s.filters, ...f } })),
      resetFilters: () => set({ filters: DEFAULT_FILTERS }),
      setSort: (key) =>
        set((s) => ({ sortKey: key, sortDir: s.sortKey === key && s.sortDir === 'desc' ? 'asc' : 'desc' })),
      setTimeframe: (t) => {
        set({ timeframe: t });
        // Every list that shows "{TF} change" must follow the new timeframe.
        if (typeof window !== 'undefined') void get().loadTimeframePerformance();
      },
      loadTimeframePerformance: async () => {
        if (tfGenericInFlight) return tfGenericInFlight;
        const interval = get().timeframe;
        tfGenericInFlight = (async () => {
          set({ tfPerformanceLoading: true, tfPerformanceError: null });
          try {
            const data = await fetchTfPoints(
              `/api/timeframe-performance?interval=${interval}&market=all&perMarket=400`,
            );
            // Discard if the user switched timeframe while fetching.
            if (get().timeframe !== interval) return;
            const map: Record<string, TimeframeChangePoint> = {};
            for (const p of data) map[p.recordId] = p;
            set({
              tfPerformance: map,
              tfPerformanceInterval: interval,
              tfPerformanceFetchedAt: Date.now(),
              tfPerformanceCovered: data.length,
              tfPerformanceLoading: false,
            });
          } catch (err) {
            if (get().timeframe === interval) {
              set({
                tfPerformanceLoading: false,
                tfPerformanceError: err instanceof Error ? err.message : 'Timeframe performance failed',
              });
            }
          } finally {
            tfGenericInFlight = null;
          }
        })();
        return tfGenericInFlight;
      },
      loadTimeframePerformanceFor: async (recordIds) => {
        const ids = [...new Set(recordIds)].slice(0, 200);
        if (ids.length === 0 || typeof window === 'undefined') return;
        const interval = get().timeframe;
        const key = `${interval}:${[...ids].sort().join(',')}`;
        const existing = tfForInFlight.get(key);
        if (existing) return existing;
        const promise = (async () => {
          try {
            const data = await fetchTfPoints(
              `/api/timeframe-performance?interval=${interval}&symbols=${encodeURIComponent(ids.join(','))}`,
            );
            if (get().timeframe !== interval || data.length === 0) return;
            set((s) => {
              const merged = { ...(s.tfPerformanceInterval === interval ? s.tfPerformance : {}) };
              for (const p of data) merged[p.recordId] = p;
              return {
                tfPerformance: merged,
                tfPerformanceInterval: interval,
                tfPerformanceFetchedAt: Date.now(),
                tfPerformanceCovered: Object.keys(merged).length,
              };
            });
          } catch {
            // Supplementary fetch for visible rows — generic data/error state stays authoritative.
          } finally {
            tfForInFlight.delete(key);
          }
        })();
        tfForInFlight.set(key, promise);
        return promise;
      },
      setTheme: (t) => {
        set({ theme: t });
        if (typeof document !== 'undefined') {
          document.documentElement.classList.toggle('dark', t === 'dark');
        }
      },
      toggleSidebar: () => set((s) => ({ sidebarCollapsed: !s.sidebarCollapsed })),
      setChartSymbol: (id) => set({ chartSymbol: id }),
      setVisiblePanels: (panels) => set({ visiblePanels: panels }),

      addWatchlist: (name) =>
        set((s) => ({
          watchlists: [...s.watchlists, { id: `wl-${Date.now()}`, name, symbols: [], notes: {} }],
        })),
      renameWatchlist: (id, name) =>
        set((s) => ({ watchlists: s.watchlists.map((w) => (w.id === id ? { ...w, name } : w)) })),
      deleteWatchlist: (id) => set((s) => ({ watchlists: s.watchlists.filter((w) => w.id !== id) })),
      toggleWatchSymbol: (watchlistId, recordId) =>
        set((s) => ({
          watchlists: s.watchlists.map((w) =>
            w.id !== watchlistId
              ? w
              : {
                  ...w,
                  symbols: w.symbols.includes(recordId)
                    ? w.symbols.filter((x) => x !== recordId)
                    : [...w.symbols, recordId],
                },
          ),
        })),
      setWatchNote: (watchlistId, recordId, note) =>
        set((s) => ({
          watchlists: s.watchlists.map((w) =>
            w.id === watchlistId ? { ...w, notes: { ...w.notes, [recordId]: note } } : w,
          ),
        })),
      moveWatchSymbol: (watchlistId, recordId, dir) =>
        set((s) => ({
          watchlists: s.watchlists.map((w) => {
            if (w.id !== watchlistId) return w;
            const i = w.symbols.indexOf(recordId);
            const j = i + dir;
            if (i < 0 || j < 0 || j >= w.symbols.length) return w;
            const symbols = [...w.symbols];
            [symbols[i], symbols[j]] = [symbols[j], symbols[i]];
            return { ...w, symbols };
          }),
        })),

      addAlert: (rule) =>
        set((s) => ({
          alerts: [...s.alerts, { ...rule, id: `al-${Date.now()}`, lastTriggeredAt: null, createdAt: Date.now() }],
        })),
      toggleAlert: (id) =>
        set((s) => ({ alerts: s.alerts.map((a) => (a.id === id ? { ...a, enabled: !a.enabled } : a)) })),
      deleteAlert: (id) => set((s) => ({ alerts: s.alerts.filter((a) => a.id !== id) })),
      markEventsRead: () => set((s) => ({ alertEvents: s.alertEvents.map((e) => ({ ...e, read: true })) })),
      pushAlertEvent: (e) => set((s) => ({ alertEvents: [e, ...s.alertEvents].slice(0, 200) })),
      markAlertTriggered: (id) => set((s) => ({ alerts: s.alerts.map((a) => (a.id === id ? { ...a, lastTriggeredAt: Date.now() } : a)) })),

      saveScreener: (name) =>
        set((s) => ({
          savedScreeners: [
            ...s.savedScreeners,
            { id: `sc-${Date.now()}`, name, filters: s.filters, sortKey: s.sortKey, sortDir: s.sortDir, timeframe: s.timeframe, createdAt: Date.now() },
          ],
        })),
      applyScreener: (id) => {
        const sc = get().savedScreeners.find((x) => x.id === id);
        if (sc) {
          set({ filters: sc.filters, sortKey: sc.sortKey, sortDir: sc.sortDir, timeframe: sc.timeframe });
          if (typeof window !== 'undefined') void get().loadTimeframePerformance();
        }
      },
      deleteScreener: (id) => set((s) => ({ savedScreeners: s.savedScreeners.filter((x) => x.id !== id) })),
      duplicateScreener: (id) => {
        const sc = get().savedScreeners.find((x) => x.id === id);
        if (sc) set((s) => ({ savedScreeners: [...s.savedScreeners, { ...sc, id: `sc-${Date.now()}`, name: `${sc.name} (copy)` }] }));
      },

      init: () => {
        if (started) return;
        started = true;
        set({ initialized: true });

        // 1) REST snapshot for instant data + reconciliation
        const loadSnapshot = async () => {
          try {
            const [spot, usdtm, coinm] = await Promise.allSettled([
              fetchTickers('SPOT'),
              fetchTickers('USDT-M'),
              fetchTickers('COIN-M'),
            ]);
            const merged: Record<string, MarketRecord> = {};
            for (const r of [spot, usdtm, coinm]) {
              if (r.status === 'fulfilled') r.value.forEach((m) => (merged[m.id] = m));
            }
            set((s) => ({
              markets: { ...merged, ...s.markets },
              lastSnapshotAt: Date.now(),
              snapshotError: null,
            }));
          } catch (err) {
            set({ snapshotError: err instanceof Error ? err.message : 'Snapshot failed' });
          }
        };
        void loadSnapshot();

        // 2) WebSocket streams for live updates
        const marketTypes: MarketType[] = ['SPOT', 'USDT-M', 'COIN-M'];
        marketTypes.forEach((mt) => {
          const stream = getStream(mt);
          stream.onStatus((_, status) => {
            set((s) => ({
              statuses: {
                ...s.statuses,
                [mt]: { state: status.state, lastMessageAt: status.lastMessageAt, reconnectAttempts: status.reconnectAttempts },
              },
            }));
            // Reconcile with a fresh REST snapshot after reconnect
            if (status.state === 'LIVE' && status.reconnectAttempts === 0 && status.lastMessageAt) {
              void loadSnapshot();
            }
          });
          stream.onUpdate((_, updates) => {
            set((s) => {
              const next = { ...s.markets };
              for (const u of updates) {
                const uid = u.id ?? `${mt}:${u.symbol}`;
                const existing = next[uid];
                if (existing) {
                  next[uid] = { ...existing, ...u, id: existing.id, marketType: existing.marketType, symbol: existing.symbol };
                }
              }
              return { markets: next };
            });
          });
        });
        startAllStreams();

        // 3) Periodic REST reconciliation (every 60s) — keeps funding/OI fresh too
        setInterval(() => void loadSnapshot(), 60_000);

        // 4) Timeframe candle performance ("{TF} change") — follows the
        //    selected timeframe and refreshes while candles form.
        void get().loadTimeframePerformance();
        setInterval(() => void get().loadTimeframePerformance(), 20_000);
      },
    }),
    {
      name: 'smart-cex-scanner',
      storage: createJSONStorage(() => localStorage),
      partialize: (s) => ({
        filters: s.filters,
        sortKey: s.sortKey,
        sortDir: s.sortDir,
        timeframe: s.timeframe,
        theme: s.theme,
        sidebarCollapsed: s.sidebarCollapsed,
        watchlists: s.watchlists,
        alerts: s.alerts,
        alertEvents: s.alertEvents,
        savedScreeners: s.savedScreeners,
        visiblePanels: s.visiblePanels,
      }),
    },
  ),
);

/** Overall connection state = worst of the three markets. */
export function useOverallStatus(): ConnectionState {
  const statuses = useAppStore((s) => s.statuses);
  const states = Object.values(statuses).map((s) => s.state);
  if (states.every((s) => s === 'LIVE')) return 'LIVE';
  if (states.some((s) => s === 'DISCONNECTED')) return 'DISCONNECTED';
  if (states.some((s) => s === 'RECONNECTING')) return 'RECONNECTING';
  if (states.some((s) => s === 'DELAYED')) return 'DELAYED';
  return 'CONNECTING';
}
