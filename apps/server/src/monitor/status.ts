import type { Status, WindowMetrics } from "@status-light/shared";
import { computeMetrics, type Sample } from "./window";

export const THRESHOLDS = {
  downConsecutiveFailures: 3,
  downSuccessRate: 0.5,
  degradedP95Ms: 400,
  degradedSuccessRate: 0.9,
  recoveryStreak: 3,
} as const;

export interface Classified {
  status: Status;
  reason: string;
}

export interface Decision extends Classified {
  /** Окно нужно очистить до последних здоровых проверок (после восстановления). */
  resetWindow: boolean;
}

const RANK: Record<Status, number> = { UP: 0, DEGRADED: 1, DOWN: 2 };

const pct = (x: number) => `${Math.round(x * 100)}%`;

/** Статус по метрикам окна, без учёта истории. */
export function classify(m: WindowMetrics): Classified {
  if (m.consecutiveFailures >= THRESHOLDS.downConsecutiveFailures)
    return { status: "DOWN", reason: `${m.consecutiveFailures} неудачных проверки подряд` };
  if (m.successRate < THRESHOLDS.downSuccessRate) return { status: "DOWN", reason: `успешных ${pct(m.successRate)}` };
  if (m.p95 !== null && m.p95 > THRESHOLDS.degradedP95Ms) return { status: "DEGRADED", reason: `p95 ${m.p95} мс` };
  if (m.successRate < THRESHOLDS.degradedSuccessRate) return { status: "DEGRADED", reason: `успешных ${pct(m.successRate)}` };
  return { status: "UP", reason: "ok" };
}

/** Здоровая проверка: успех, быстро и (для api) не через кэш. */
export function isHealthy(s: Sample): boolean {
  return s.ok && s.latencyMs <= THRESHOLDS.degradedP95Ms && !s.fallback;
}

export function healthyStreak(samples: readonly Sample[]): number {
  let n = 0;
  for (let i = samples.length - 1; i >= 0 && isHealthy(samples[i]!); i--) n++;
  return n;
}

/**
 * Конечный автомат статусов с гистерезисом:
 * ухудшение — сразу; возврат в UP — только после 3 здоровых проверок подряд.
 */
export function nextStatus(prev: Status, samples: readonly Sample[]): Decision {
  let c = classify(computeMetrics(samples));
  const last = samples[samples.length - 1];
  if (c.status === "UP" && last?.ok && last.fallback) c = { status: "DEGRADED", reason: "fallback:cache" };

  if (prev === "UP") return { ...c, resetWindow: false };

  if (healthyStreak(samples) >= THRESHOLDS.recoveryStreak) {
    return { status: "UP", reason: "3 здоровые проверки подряд", resetWindow: true };
  }
  // Из плохого состояния — только ухудшение; улучшение лишь до UP по серии здоровых.
  if (RANK[c.status] > RANK[prev]) return { ...c, resetWindow: false };
  return { status: prev, reason: c.status === "UP" ? "ждём 3 здоровые проверки подряд" : c.reason, resetWindow: false };
}
