import type { RequestEvent } from "@status-light/shared";
import { BaseService } from "./base";
import { request } from "../httpClient";
import { randInt } from "../util";

export interface DbGate {
  /** Можно ли сейчас идти в db (circuit breaker). */
  canRequest(): boolean;
  onSuccess(): void;
  onFailure(): void;
}

const alwaysOpenGate: DbGate = { canRequest: () => true, onSuccess: () => {}, onFailure: () => {} };

/** API: GET /work идёт в db, при ошибке берёт ответ из cache. */
export class ApiService extends BaseService {
  onCall: (ev: RequestEvent) => void = () => {};
  /** Последний ответ /work был из кэша. */
  usingFallback = false;
  gate: DbGate = alwaysOpenGate;

  constructor(port: number, dbPort: number, cachePort: number) {
    super("api", port);
    this.route("GET", "/work", async () => {
      if (this.gate.canRequest()) {
        const r = await request("GET", dbPort, "/query", { timeoutMs: 1000 });
        this.onCall({ from: "api", to: "db", ok: r.ok, latencyMs: r.latencyMs, path: "main" });
        if (r.ok) {
          this.gate.onSuccess();
          this.usingFallback = false;
          // Обновляем кэш последним удачным ответом db (не ждём).
          void request("POST", cachePort, "/set", { timeoutMs: 500, body: r.body });
          return { status: 200, body: { ok: true, path: "main", data: r.body } };
        }
        this.gate.onFailure();
      }
      const c = await request("GET", cachePort, "/get", { timeoutMs: 500 });
      this.onCall({ from: "api", to: "cache", ok: c.ok, latencyMs: c.latencyMs, path: "fallback" });
      this.usingFallback = true;
      if (c.ok) return { status: 200, body: { ok: true, path: "fallback", data: c.body } };
      return { status: 503, body: { ok: false, error: "db и cache недоступны" } };
    });
  }

  protected baseLatency(): number {
    return randInt(2, 6);
  }

  protected extraHealth(): Record<string, unknown> {
    return { fallback: this.usingFallback };
  }
}
