import { SERVICE_IDS, type ProbePoint, type ServiceId, type Status } from "@status-light/shared";
import { publish } from "../events";
import { request } from "../httpClient";
import { log } from "../log";
import type { Services } from "../services";
import { nextStatus, THRESHOLDS } from "./status";
import { computeMetrics, pushSample, type Sample } from "./window";

export const PROBE_INTERVAL_MS = 2000;
export const PROBE_TIMEOUT_MS = 1500;
const HISTORY = 30; // 30 проверок × 2 с = минута для спарклайнов

interface Track {
  window: Sample[];
  status: Status;
  reason: string;
  history: ProbePoint[];
  since: number;
}

export class Monitor {
  private tracks: Record<ServiceId, Track>;
  private timer: NodeJS.Timeout | null = null;
  onProbed: (id: ServiceId) => void = () => {};

  constructor(private services: Services) {
    const now = Date.now();
    this.tracks = Object.fromEntries(
      SERVICE_IDS.map((id) => [id, { window: [], status: "UP", reason: "ok", history: [], since: now }]),
    ) as unknown as Record<ServiceId, Track>;
  }

  start(): void {
    this.timer = setInterval(() => void this.probeAll(), PROBE_INTERVAL_MS);
  }

  stop(): void {
    if (this.timer) clearInterval(this.timer);
  }

  status(id: ServiceId): Status {
    return this.tracks[id].status;
  }

  /** Сколько миллисекунд сервис в текущем статусе. */
  statusAge(id: ServiceId, now = Date.now()): number {
    return now - this.tracks[id].since;
  }

  view(id: ServiceId) {
    const t = this.tracks[id];
    return { status: t.status, reason: t.reason, metrics: computeMetrics(t.window), history: [...t.history] };
  }

  async probeAll(): Promise<void> {
    const results = await Promise.all(SERVICE_IDS.map((id) => this.probe(id)));
    log(
      results.every((r) => r.ok) ? "info" : "warn",
      "monitor: " + results.map((r) => `${r.service} ${r.ok ? `${r.latencyMs}ms ok` : `FAIL ${r.error}`}`).join(" · "),
    );
  }

  private async probe(id: ServiceId) {
    const r = await request("GET", this.services[id].port, "/health", { timeoutMs: PROBE_TIMEOUT_MS });
    const body = r.body as { fallback?: boolean } | undefined;
    const sample: Sample = { at: Date.now(), ok: r.ok, latencyMs: r.latencyMs, fallback: id === "api" && body?.fallback === true };
    publish("probe", { service: id, ok: r.ok, latencyMs: r.latencyMs });

    const t = this.tracks[id];
    t.window = pushSample(t.window, sample);
    t.history.push({ at: sample.at, ok: sample.ok, latencyMs: sample.latencyMs });
    if (t.history.length > HISTORY) t.history.shift();

    const d = nextStatus(t.status, t.window);
    if (d.resetWindow) t.window = t.window.slice(-THRESHOLDS.recoveryStreak);
    const from = t.status;
    t.reason = d.reason;
    if (d.status !== from) {
      t.status = d.status;
      t.since = Date.now();
      log(d.status === "UP" ? "info" : d.status === "DOWN" ? "error" : "warn", `monitor: ${id} ${from} → ${d.status} (${d.reason})`);
      publish("status", { service: id, from, to: d.status, reason: d.reason });
    }
    this.onProbed(id);
    return { service: id, ok: r.ok, latencyMs: r.latencyMs, error: r.error };
  }
}
