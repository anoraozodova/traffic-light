"use client";
import { useEffect } from "react";
import type { IncidentsResponse, WsMessage } from "@status-light/shared";
import { API_URL, WS_URL } from "./config";
import { DEMO, startDemo } from "./demo";
import { packets, store } from "./store";
import { CHAOS_VERB, NAMES } from "./texts";

const MAX_LOGS = 100;

function handle(m: WsMessage) {
  switch (m.type) {
    case "snapshot":
      store.set({ snapshot: m.data });
      return;
    case "service":
      store.set((s) =>
        s.snapshot ? { snapshot: { ...s.snapshot, services: { ...s.snapshot.services, [m.data.id]: m.data } } } : {},
      );
      return;
    case "status":
      store.set((s) => {
        if (!s.snapshot) return {};
        const svc = s.snapshot.services[m.data.service];
        return {
          snapshot: {
            ...s.snapshot,
            services: { ...s.snapshot.services, [m.data.service]: { ...svc, status: m.data.to, reason: m.data.reason } },
          },
        };
      });
      return;
    case "breaker":
      store.set((s) => (s.snapshot ? { snapshot: { ...s.snapshot, breaker: m.data.state } } : {}));
      return;
    case "presence":
      store.set((s) => (s.snapshot ? { snapshot: { ...s.snapshot, online: m.data.online } } : {}));
      return;
    case "chaos": {
      const { service, mode } = m.data;
      if (service === "all" || mode === "heal") {
        store.toast("Кто-то нажал «Починить всё»", "ok");
        return;
      }
      store.set((s) => ({ jolts: { ...s.jolts, [service]: s.jolts[service] + 1 } }));
      store.toast(`Кто-то ${CHAOS_VERB[mode]} ${NAMES[service].acc}`, "warn");
      return;
    }
    case "incident": {
      const prev = store.get().incidents.find((i) => i._id === m.data._id);
      store.upsertIncident(m.data);
      if (m.data.resolvedAt && !prev?.resolvedAt && m.data.detectedAt) {
        const sec = Math.round((Date.parse(m.data.resolvedAt) - Date.parse(m.data.startedAt)) / 1000);
        store.toast(`${NAMES[m.data.service].restored} за ${sec} с`, "ok");
      }
      return;
    }
    case "log":
      store.set((s) => ({ logs: [...s.logs, { at: m.at, level: m.data.level, text: m.data.text }].slice(-MAX_LOGS) }));
      return;
    case "request":
      packets.emit({ kind: "request", data: m.data });
      return;
    case "probe":
      packets.emit({ kind: "probe", data: m.data });
      return;
  }
}

/** Подключение к WebSocket с экспоненциальной задержкой 1, 2, 4… до 15 с. */
export function useRealtime(): void {
  useEffect(() => {
    if (DEMO) {
      store.set({ conn: "open", everConnected: true, logs: [] });
      return startDemo(handle);
    }
    let ws: WebSocket | null = null;
    let attempt = 0;
    let timer: ReturnType<typeof setTimeout> | null = null;
    let stopped = false;

    const loadIncidents = async () => {
      try {
        const r = await fetch(`${API_URL}/api/incidents?limit=50`);
        if (r.ok) store.setIncidents(((await r.json()) as IncidentsResponse).incidents);
      } catch {
        /* покажем, когда придут события */
      }
    };

    const connect = () => {
      if (stopped) return;
      store.set({ conn: "connecting" });
      ws = new WebSocket(WS_URL);
      ws.onopen = () => {
        attempt = 0;
        store.set({ conn: "open", everConnected: true, logs: [] });
        void loadIncidents();
      };
      ws.onmessage = (e) => {
        try {
          handle(JSON.parse(e.data as string) as WsMessage);
        } catch {
          /* битое сообщение — пропускаем */
        }
      };
      ws.onclose = () => {
        if (stopped) return;
        store.set({ conn: "closed" });
        const delay = Math.min(15_000, 1000 * 2 ** attempt++);
        timer = setTimeout(connect, delay);
      };
      ws.onerror = () => ws?.close();
    };

    connect();
    return () => {
      stopped = true;
      if (timer) clearTimeout(timer);
      ws?.close();
    };
  }, []);
}
