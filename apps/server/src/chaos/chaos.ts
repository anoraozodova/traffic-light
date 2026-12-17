import { SERVICE_META, type ChaosMode, type ServiceId } from "@status-light/shared";
import { publish } from "../events";
import { log } from "../log";
import type { Services } from "../services";
import { serviceList } from "../services";
import { randInt } from "../util";
import { RateLimiter } from "./rateLimit";

export const MAX_BROKEN = 2;
export const CHAOS_COOLDOWN_MS = 10_000;

export type ChaosResult = { ok: true } | { ok: false; status: 409 | 429; error: string; retryAfterMs?: number };

/** Чистая проверка: можно ли сломать сервис. */
export function checkChaos(broken: readonly ServiceId[], service: ServiceId, maxBroken = MAX_BROKEN): ChaosResult {
  if (broken.includes(service)) {
    return { ok: false, status: 409, error: `${SERVICE_META[service].name} уже сломан(а) — подожди восстановления` };
  }
  if (broken.length >= maxBroken) {
    return { ok: false, status: 409, error: "Сначала дай системе восстановиться: сломано уже 2 сервиса" };
  }
  return { ok: true };
}

/** Чистая проверка: можно ли нажать «Починить всё». */
export function checkHeal(broken: readonly ServiceId[]): ChaosResult {
  if (broken.length < 2) return { ok: false, status: 409, error: "«Починить всё» доступно, когда сломано больше одного сервиса" };
  return { ok: true };
}

const VERBS: Record<ChaosMode, string> = { slow: "замедлил", flaky: "заставил сбоить", down: "уронил" };

export class Chaos {
  private timers = new Map<ServiceId, { endsAt: number; timer: NodeJS.Timeout }>();
  readonly limiter = new RateLimiter(1, CHAOS_COOLDOWN_MS);

  constructor(private services: Services) {}

  broken(): ServiceId[] {
    return serviceList(this.services)
      .filter((s) => s.mode !== "healthy" || s.booting)
      .map((s) => s.id);
  }

  endsAt(id: ServiceId): number | null {
    return this.timers.get(id)?.endsAt ?? null;
  }

  async apply(ip: string, service: ServiceId, mode: ChaosMode): Promise<ChaosResult> {
    const check = checkChaos(this.broken(), service);
    if (!check.ok) return check;
    const rl = this.limiter.take(ip);
    if (!rl.allowed) return { ok: false, status: 429, error: "Слишком часто: одно действие в 10 секунд", retryAfterMs: rl.retryAfterMs };

    const durationMs = randInt(20_000, 40_000);
    const endsAt = Date.now() + durationMs;
    const timer = setTimeout(() => void this.end(service, "сбой закончился сам"), durationMs);
    this.timers.set(service, { endsAt, timer });
    log("warn", `chaos: кто-то ${VERBS[mode]} ${service} (на ${Math.round(durationMs / 1000)} с)`);
    publish("chaos", { service, mode });
    await this.services[service].setMode(mode);
    return { ok: true };
  }

  async healAll(ip: string): Promise<ChaosResult> {
    const check = checkHeal(this.broken());
    if (!check.ok) return check;
    const rl = this.limiter.take(ip);
    if (!rl.allowed) return { ok: false, status: 429, error: "Слишком часто: одно действие в 10 секунд", retryAfterMs: rl.retryAfterMs };
    log("info", "chaos: кто-то нажал «Починить всё»");
    publish("chaos", { service: "all", mode: "heal" });
    await Promise.all(this.broken().map((id) => this.end(id, "починено вручную")));
    return { ok: true };
  }

  /** Снять сбой (таймер, «Починить всё» или healer). */
  async end(service: ServiceId, why: string): Promise<void> {
    this.clearTimer(service);
    const svc = this.services[service];
    if (svc.booting || svc.mode === "healthy") return;
    log("info", `chaos: ${service} — ${why}`);
    await svc.setMode("healthy");
  }

  clearTimer(service: ServiceId): void {
    const t = this.timers.get(service);
    if (t) clearTimeout(t.timer);
    this.timers.delete(service);
  }
}
