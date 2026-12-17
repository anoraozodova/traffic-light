"use client";
import { useSyncExternalStore } from "react";
import {
  computeStats,
  SERVICE_IDS,
  type Incident,
  type LogLine,
  type ProbeEvent,
  type RequestEvent,
  type ServiceId,
  type StateSnapshot,
} from "@status-light/shared";

export type ConnState = "connecting" | "open" | "closed";

export interface Toast {
  id: number;
  text: string;
  tone: "warn" | "ok" | "info";
}

export interface AppState {
  snapshot: StateSnapshot | null;
  incidents: Incident[];
  mttdMs: number | null;
  mttrMs: number | null;
  logs: LogLine[];
  conn: ConnState;
  everConnected: boolean;
  /** Счётчики «рывков» корпуса при событии chaos. */
  jolts: Record<ServiceId, number>;
  toasts: Toast[];
  /** До какого времени (epoch ms) нельзя нажимать хаос. */
  cooldownUntil: number;
}

const zero = () => Object.fromEntries(SERVICE_IDS.map((id) => [id, 0])) as Record<ServiceId, number>;

let state: AppState = {
  snapshot: null,
  incidents: [],
  mttdMs: null,
  mttrMs: null,
  logs: [],
  conn: "connecting",
  everConnected: false,
  jolts: zero(),
  toasts: [],
  cooldownUntil: 0,
};

const listeners = new Set<() => void>();

export const store = {
  get: () => state,
  set(patch: Partial<AppState> | ((s: AppState) => Partial<AppState>)) {
    const p = typeof patch === "function" ? patch(state) : patch;
    state = { ...state, ...p };
    listeners.forEach((l) => l());
  },
  subscribe(l: () => void) {
    listeners.add(l);
    return () => listeners.delete(l);
  },
  setIncidents(incidents: Incident[]) {
    store.set({ incidents, ...computeStats(incidents) });
  },
  upsertIncident(inc: Incident) {
    const list = [inc, ...state.incidents.filter((i) => i._id !== inc._id)]
      .sort((a, b) => b.startedAt.localeCompare(a.startedAt))
      .slice(0, 50);
    store.setIncidents(list);
  },
  toast(text: string, tone: Toast["tone"] = "info") {
    const id = Date.now() + Math.random();
    store.set((s) => ({ toasts: [...s.toasts, { id, text, tone }].slice(-3) }));
    setTimeout(() => store.set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })), 4500);
  },
};

export function useApp<T>(selector: (s: AppState) => T): T {
  return useSyncExternalStore(store.subscribe, () => selector(state), () => selector(state));
}

/** Поток «пакетов» для схемы — отдельно от React-состояния, чтобы не ререндерить всё 20 раз в секунду. */
export type Packet = { kind: "request"; data: RequestEvent } | { kind: "probe"; data: ProbeEvent };
const packetListeners = new Set<(p: Packet) => void>();
export const packets = {
  emit: (p: Packet) => packetListeners.forEach((l) => l(p)),
  subscribe(l: (p: Packet) => void) {
    packetListeners.add(l);
    return () => packetListeners.delete(l);
  },
};
