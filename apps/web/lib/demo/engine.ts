/**
 * Демо-режим: весь бэкенд Status Light, смоделированный в браузере.
 * Используются те же чистые функции, что и на сервере (окно, автомат статусов,
 * circuit breaker, лимиты, правило healer'а); вместо HTTP — моделируемые задержки и отказы.
 */
import {
  BOOT_MS,
  CHAOS_COOLDOWN_MS,
  checkChaos,
  checkHeal,
  CircuitBreaker,
  computeMetrics,
  DEFAULT_BREAKER,
  MAX_BROKEN,
  nextStatus,
  pushSample,
  RateLimiter,
  SERVICE_IDS,
  SERVICE_META,
  shouldRestart,
  THRESHOLDS,
  type ChaosMode,
  type ChaosResult,
  type FailureMode,
  type Incident,
  type LogLevel,
  type ProbePoint,
  type Sample,
  type ServiceId,
  type ServiceState,
  type StateSnapshot,
  type Status,
  type WsMessage,
  type WsPayloads,
  type WsType,
} from "@status-light/shared";

const rand = (a: number, b: number) => Math.floor(a + Math.random() * (b - a + 1));
const BASE: Record<ServiceId, [number, number]> = { api: [2, 6], db: [20, 60], queue: [3, 10], cache: [2, 8] };
const PROBE_TIMEOUT = 1500;

interface Svc {
  mode: FailureMode;
  booting: boolean;
  window: Sample[];
  status: Status;
  reason: string;
  since: number;
  history: ProbePoint[];
  chaosEndsAt: number | null;
  chaosTimer: ReturnType<typeof setTimeout> | null;
  lastRestart: number;
}

type Call = { ok: boolean; latencyMs: number };

export class DemoEngine {
  private svc = {} as Record<ServiceId, Svc>;
  private breaker: CircuitBreaker;
  private limiter = new RateLimiter(1, CHAOS_COOLDOWN_MS);
  private usingFallback = false;
  private cacheFilled = false;
  private timers: ReturnType<typeof setInterval>[] = [];
  private incidents = new Map<ServiceId, Incident>();
  private stopped = false;

  constructor(private emit: (m: WsMessage) => void) {
    const now = Date.now();
    for (const id of SERVICE_IDS) {
      this.svc[id] = { mode: "healthy", booting: false, window: [], status: "UP", reason: "ok", since: now, history: [], chaosEndsAt: null, chaosTimer: null, lastRestart: 0 };
    }
    this.breaker = new CircuitBreaker(DEFAULT_BREAKER, Date.now, (state) => {
      this.log(state === "closed" ? "info" : "warn", `breaker api→db: ${state}`);
      this.pub("breaker", { state });
      const text = state === "open" ? "breaker api→db открыт" : state === "closed" ? "breaker api→db закрыт" : null;
      if (text) for (const id of ["db", "api"] as const) this.note(id, text);
    });
  }

  start(): void {
    this.pub("snapshot", this.snapshot());
    this.log("info", "demo: сервер работает прямо в браузере — те же правила, что и на настоящем бэкенде");
    this.timers.push(setInterval(() => void this.probeAll(), 2000));
    this.timers.push(setInterval(() => this.heal(), 1000));
    this.timers.push(setInterval(() => this.pub("presence", { online: 1 }), 5000));
    this.timers.push(setInterval(() => this.sweepIncidents(), 2000));
    this.loop(5, 10, () => this.visitApi());
    this.loop(1, 2, () => this.visitQueue());
  }

  stop(): void {
    this.stopped = true;
    this.timers.forEach(clearInterval);
  }

  // ---------- хаос ----------
  broken(): ServiceId[] {
    return SERVICE_IDS.filter((id) => this.svc[id].mode !== "healthy" || this.svc[id].booting);
  }

  apply(service: ServiceId, mode: ChaosMode): ChaosResult {
    const check = checkChaos(this.broken(), service);
    if (!check.ok) return check;
    const rl = this.limiter.take("me");
    if (!rl.allowed) return { ok: false, status: 429, error: "Слишком часто: одно действие в 10 секунд", retryAfterMs: rl.retryAfterMs };
    const s = this.svc[service];
    const dur = rand(20_000, 40_000);
    s.chaosEndsAt = Date.now() + dur;
    s.chaosTimer = setTimeout(() => this.endChaos(service, "сбой закончился сам"), dur);
    s.mode = mode;
    const verb = { slow: "замедлил", flaky: "заставил сбоить", down: "уронил" }[mode];
    this.log("warn", `chaos: кто-то ${verb} ${service} (на ${Math.round(dur / 1000)} с)`);
    this.pub("chaos", { service, mode });
    this.openIncident(service, mode);
    this.pubService(service);
    return { ok: true };
  }

  healAll(): ChaosResult {
    const check = checkHeal(this.broken());
    if (!check.ok) return check;
    const rl = this.limiter.take("me");
    if (!rl.allowed) return { ok: false, status: 429, error: "Слишком часто: одно действие в 10 секунд", retryAfterMs: rl.retryAfterMs };
    this.log("info", "chaos: кто-то нажал «Починить всё»");
    this.pub("chaos", { service: "all", mode: "heal" });
    for (const id of this.broken()) this.endChaos(id, "починено вручную");
    return { ok: true };
  }

  private endChaos(id: ServiceId, why: string) {
    const s = this.svc[id];
    if (s.chaosTimer) clearTimeout(s.chaosTimer);
    s.chaosTimer = null;
    s.chaosEndsAt = null;
    if (s.booting || s.mode === "healthy") return;
    this.log("info", `chaos: ${id} — ${why}`);
    s.mode = "healthy";
    this.pubService(id);
  }

  // ---------- моделирование вызовов ----------
  /** Вызов сервиса: ответ, ошибка или отказ соединения — с реальной задержкой. */
  private call(id: ServiceId, timeoutMs: number, health = false): Promise<Call> {
    const s = this.svc[id];
    if (s.mode === "down" || s.booting) return wait(rand(1, 3)).then(() => ({ ok: false, latencyMs: rand(1, 3) }));
    let ms = health ? rand(1, 3) : rand(...BASE[id]);
    if (s.mode === "slow") ms += rand(600, 1200);
    const fail = s.mode === "flaky" && Math.random() < 0.5;
    if (ms > timeoutMs) return wait(timeoutMs).then(() => ({ ok: false, latencyMs: timeoutMs }));
    return wait(ms).then(() => ({ ok: !fail, latencyMs: ms }));
  }

  private async visitApi() {
    const t0 = performance.now();
    const api = await this.call("api", 3000);
    let ok = api.ok;
    if (api.ok) {
      let served = false;
      if (this.breaker.canRequest()) {
        const db = await this.call("db", 1000);
        this.pub("request", { from: "api", to: "db", ok: db.ok, latencyMs: db.latencyMs, path: "main" });
        if (db.ok) {
          this.breaker.onSuccess();
          this.usingFallback = false;
          if (!this.svc.cache.booting && this.svc.cache.mode !== "down") this.cacheFilled = true;
          served = true;
        } else this.breaker.onFailure();
      }
      if (!served) {
        const c = await this.call("cache", 500);
        const cok = c.ok && this.cacheFilled;
        this.pub("request", { from: "api", to: "cache", ok: cok, latencyMs: c.latencyMs, path: "fallback" });
        this.usingFallback = true;
        ok = cok;
      }
    }
    this.pub("request", { from: "visitors", to: "api", ok, latencyMs: Math.round(performance.now() - t0), path: "main" });
  }

  private async visitQueue() {
    const t0 = performance.now();
    const q = await this.call("queue", 3000);
    if (q.ok) {
      const db = await this.call("db", 1000);
      this.pub("request", { from: "queue", to: "db", ok: db.ok, latencyMs: db.latencyMs, path: "main" });
    }
    this.pub("request", { from: "visitors", to: "queue", ok: q.ok, latencyMs: Math.round(performance.now() - t0), path: "main" });
  }

  private loop(min: number, max: number, fire: () => Promise<void>) {
    const tick = () => {
      if (this.stopped) return;
      void fire();
      setTimeout(tick, 1000 / rand(min, max));
    };
    tick();
  }

  // ---------- монитор ----------
  private async probeAll() {
    const rs = await Promise.all(SERVICE_IDS.map((id) => this.probe(id)));
    this.log(
      rs.every((r) => r.ok) ? "info" : "warn",
      "monitor: " + rs.map((r) => `${r.id} ${r.ok ? `${r.latencyMs}ms ok` : "FAIL ECONNREFUSED"}`).join(" · "),
    );
  }

  private async probe(id: ServiceId) {
    const r = await this.call(id, PROBE_TIMEOUT, true);
    const s = this.svc[id];
    const sample: Sample = { at: Date.now(), ok: r.ok, latencyMs: r.latencyMs, fallback: id === "api" && r.ok && this.usingFallback };
    this.pub("probe", { service: id, ok: r.ok, latencyMs: r.latencyMs });
    s.window = pushSample(s.window, sample);
    s.history.push({ at: sample.at, ok: r.ok, latencyMs: r.latencyMs });
    if (s.history.length > 30) s.history.shift();
    const d = nextStatus(s.status, s.window);
    if (d.resetWindow) s.window = s.window.slice(-THRESHOLDS.recoveryStreak);
    s.reason = d.reason;
    if (d.status !== s.status) {
      const from = s.status;
      s.status = d.status;
      s.since = Date.now();
      this.log(d.status === "UP" ? "info" : d.status === "DOWN" ? "error" : "warn", `monitor: ${id} ${from} → ${d.status} (${d.reason})`);
      this.pub("status", { service: id, from, to: d.status, reason: d.reason });
      this.onStatus(id, from, d.status, d.reason);
    }
    this.pubService(id);
    return { id, ...r };
  }

  // ---------- healer ----------
  private heal() {
    const now = Date.now();
    for (const id of SERVICE_IDS) {
      const s = this.svc[id];
      if (shouldRestart({ status: s.status, downForMs: now - s.since, booting: s.booting, sinceLastRestartMs: now - s.lastRestart })) {
        s.lastRestart = now;
        this.log("warn", `healer: restarting ${id}`);
        this.note(id, "healer: перезапуск");
        if (s.chaosTimer) clearTimeout(s.chaosTimer);
        s.chaosEndsAt = null;
        s.booting = true;
        this.pubService(id);
        this.log("info", `${id}: boot ${BOOT_MS / 1000}s`);
        setTimeout(() => {
          s.booting = false;
          s.mode = "healthy";
          this.log("info", `${id}: ready`);
          this.pubService(id);
        }, BOOT_MS);
      }
    }
  }

  // ---------- инциденты ----------
  private openIncident(service: ServiceId, mode: ChaosMode) {
    const now = new Date().toISOString();
    const fem = service === "db" || service === "queue";
    const verb = { slow: "замедлен", flaky: "сбоит", down: "уронен" }[mode] + (fem && mode !== "flaky" ? "а" : "");
    const inc: Incident = {
      _id: crypto.randomUUID?.() ?? String(Math.random()),
      service,
      cause: `chaos:${mode}`,
      startedAt: now,
      worstStatus: mode === "down" ? "DOWN" : "DEGRADED",
      timeline: [{ at: now, text: `${SERVICE_META[service].name} ${verb} (хаос)` }],
    };
    this.incidents.set(service, inc);
    this.pubIncident(inc);
  }

  private onStatus(service: ServiceId, from: Status, to: Status, reason: string) {
    const now = new Date().toISOString();
    let inc = this.incidents.get(service);
    if (to === "UP") {
      if (!inc) return;
      inc.detectedAt ??= now;
      inc.resolvedAt = now;
      inc.timeline.push({ at: now, text: "восстановлен" });
      this.incidents.delete(service);
      this.pubIncident(inc);
      return;
    }
    if (!inc) {
      inc = {
        _id: crypto.randomUUID?.() ?? String(Math.random()),
        service,
        cause: reason === "fallback:cache" ? "dependency" : "unknown",
        startedAt: now,
        worstStatus: to,
        timeline: [],
      };
      this.incidents.set(service, inc);
    }
    if (!inc.detectedAt) {
      inc.detectedAt = now;
      inc.worstStatus = to;
      inc.timeline.push({ at: now, text: `обнаружен монитором: ${to} (${reason})` });
    } else if (from !== to) {
      if (to === "DOWN") inc.worstStatus = "DOWN";
      inc.timeline.push({ at: now, text: `статус ${to} (${reason})` });
    }
    this.pubIncident(inc);
  }

  private note(service: ServiceId, text: string) {
    const inc = this.incidents.get(service);
    if (!inc || inc.timeline[inc.timeline.length - 1]?.text === text) return;
    inc.timeline.push({ at: new Date().toISOString(), text });
    this.pubIncident(inc);
  }

  private sweepIncidents() {
    const now = Date.now();
    for (const [id, inc] of this.incidents) {
      if (!inc.detectedAt && !this.broken().includes(id) && now - Date.parse(inc.startedAt) > 8000) {
        inc.timeline.push({ at: new Date().toISOString(), text: "сбой закончился до обнаружения" });
        inc.resolvedAt = new Date().toISOString();
        this.incidents.delete(id);
        this.pubIncident(inc);
      }
    }
  }

  // ---------- рассылка ----------
  private state(id: ServiceId): ServiceState {
    const s = this.svc[id];
    return { id, status: s.status, reason: s.reason, mode: s.mode, booting: s.booting, chaosEndsAt: s.chaosEndsAt, metrics: computeMetrics(s.window), history: [...s.history] };
  }

  snapshot(): StateSnapshot {
    return {
      services: Object.fromEntries(SERVICE_IDS.map((id) => [id, this.state(id)])) as Record<ServiceId, ServiceState>,
      breaker: this.breaker.state,
      broken: this.broken(),
      online: 1,
      serverTime: Date.now(),
      limits: { chaosCooldownMs: CHAOS_COOLDOWN_MS, maxBroken: MAX_BROKEN },
    };
  }

  private pubService(id: ServiceId) {
    this.pub("service", this.state(id));
    // broken меняется вместе с режимами — обновляем снимок целиком
    this.pub("snapshot", this.snapshot());
  }

  private pubIncident(inc: Incident) {
    this.pub("incident", structuredClone(inc));
  }

  private log(level: LogLevel, text: string) {
    this.pub("log", { level, text });
  }

  private pub<K extends WsType>(type: K, data: WsPayloads[K]) {
    if (!this.stopped) this.emit({ type, data, at: Date.now() } as WsMessage);
  }
}

function wait(ms: number) {
  return new Promise<void>((r) => setTimeout(r, ms));
}
