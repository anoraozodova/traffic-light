import { randomUUID } from "node:crypto";
import { SERVICE_META, type Incident, type ServiceId, type WsMessage } from "@status-light/shared";
import { publish, subscribe } from "../events";
import { log } from "../log";
import type { IncidentStore } from "./store";

const MODE_TEXT = { slow: "замедлен", flaky: "сбоит", down: "уронен" } as const;
/** Женский род: «База данных уронена», «Очередь замедлена». */
const FEMININE = new Set<ServiceId>(["db", "queue"]);
const modeText = (service: ServiceId, mode: keyof typeof MODE_TEXT) =>
  mode === "flaky" || !FEMININE.has(service) ? MODE_TEXT[mode] : `${MODE_TEXT[mode]}а`;

/**
 * Превращает события шины (хаос, статусы, breaker, healer) в инциденты с таймлайном.
 */
export class IncidentTracker {
  private open = new Map<ServiceId, Incident>();

  constructor(
    private store: IncidentStore,
    /** Сломан ли сейчас сервис (режим сбоя или загрузка). */
    private isBroken: (id: ServiceId) => boolean,
  ) {}

  start(): void {
    subscribe((m) => this.onMessage(m));
    // Сбой закончился раньше, чем монитор его заметил — закрываем без обнаружения.
    setInterval(() => {
      const now = Date.now();
      for (const [id, inc] of this.open) {
        if (!inc.detectedAt && !this.isBroken(id) && now - Date.parse(inc.startedAt) > 8000) {
          this.note(inc, "сбой закончился до обнаружения");
          inc.resolvedAt = new Date().toISOString();
          this.open.delete(id);
          void this.persist(inc);
        }
      }
    }, 2000);
  }

  onRestart(id: ServiceId): void {
    const inc = this.open.get(id);
    if (inc) {
      this.note(inc, "healer: перезапуск");
      void this.persist(inc);
    }
  }

  private onMessage(m: WsMessage): void {
    const now = new Date(m.at).toISOString();
    switch (m.type) {
      case "chaos": {
        if (m.data.service === "all" || m.data.mode === "heal") return;
        const service = m.data.service;
        const inc: Incident = {
          _id: randomUUID(),
          service,
          cause: `chaos:${m.data.mode}`,
          startedAt: now,
          worstStatus: m.data.mode === "down" ? "DOWN" : "DEGRADED",
          timeline: [{ at: now, text: `${SERVICE_META[service].name} ${modeText(service, m.data.mode)} (хаос)` }],
        };
        this.open.set(service, inc);
        void this.persist(inc);
        return;
      }
      case "status": {
        const { service, from, to, reason } = m.data;
        let inc = this.open.get(service);
        if (to === "UP") {
          if (!inc) return;
          if (!inc.detectedAt) inc.detectedAt = now;
          inc.resolvedAt = now;
          this.note(inc, "восстановлен", now);
          this.open.delete(service);
          void this.persist(inc);
          log("info", `incident: ${service} закрыт`);
          return;
        }
        if (!inc) {
          inc = {
            _id: randomUUID(),
            service,
            cause: reason === "fallback:cache" ? "dependency" : "unknown",
            startedAt: now,
            worstStatus: to,
            timeline: [],
          };
          this.open.set(service, inc);
        }
        if (!inc.detectedAt) {
          inc.detectedAt = now;
          inc.worstStatus = to;
          this.note(inc, `обнаружен монитором: ${to} (${reason})`, now);
        } else if (from !== to) {
          if (to === "DOWN") inc.worstStatus = "DOWN";
          this.note(inc, `статус ${to} (${reason})`, now);
        }
        void this.persist(inc);
        return;
      }
      case "breaker": {
        const text = m.data.state === "open" ? "breaker api→db открыт" : m.data.state === "closed" ? "breaker api→db закрыт" : null;
        if (!text) return;
        for (const id of ["db", "api"] as const) {
          const inc = this.open.get(id);
          if (inc) {
            this.note(inc, text, now);
            void this.persist(inc);
          }
        }
        return;
      }
      default:
        return;
    }
  }

  private note(inc: Incident, text: string, at = new Date().toISOString()): void {
    if (inc.timeline[inc.timeline.length - 1]?.text === text) return; // без повторов подряд
    inc.timeline.push({ at, text });
  }

  private async persist(inc: Incident): Promise<void> {
    publish("incident", structuredClone(inc));
    try {
      await this.store.save(inc);
    } catch (e) {
      log("error", `incidents: не удалось сохранить (${e instanceof Error ? e.message : e})`);
    }
  }
}
