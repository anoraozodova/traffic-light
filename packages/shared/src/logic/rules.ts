import { SERVICE_META, type ServiceId } from "../types";

export const MAX_BROKEN = 2;
export const CHAOS_COOLDOWN_MS = 10_000;
export const DOWN_BEFORE_RESTART_MS = 15_000;
export const BOOT_MS = 3000;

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

/** Чистое правило healer: пора ли перезапускать сервис. */
export function shouldRestart(opts: { status: string; downForMs: number; booting: boolean; sinceLastRestartMs: number }): boolean {
  return (
    opts.status === "DOWN" &&
    opts.downForMs > DOWN_BEFORE_RESTART_MS &&
    !opts.booting &&
    // После перезапуска даём монитору время увидеть 3 здоровые проверки.
    opts.sinceLastRestartMs > DOWN_BEFORE_RESTART_MS
  );
}
