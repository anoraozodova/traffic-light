import type { WindowMetrics } from "@status-light/shared";

export const WINDOW_SIZE = 10;

export interface Sample {
  at: number;
  ok: boolean;
  latencyMs: number;
  /** Для api: ответ шёл через запасной путь (кэш). */
  fallback?: boolean;
}

/** Добавить проверку в окно, оставив последние `size`. */
export function pushSample(window: readonly Sample[], s: Sample, size = WINDOW_SIZE): Sample[] {
  const next = [...window, s];
  return next.length > size ? next.slice(next.length - size) : next;
}

/** 95-й перцентиль (nearest-rank). */
export function percentile(values: readonly number[], p: number): number | null {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const rank = Math.ceil((p / 100) * sorted.length);
  return sorted[Math.min(sorted.length, Math.max(1, rank)) - 1] ?? null;
}

export function computeMetrics(samples: readonly Sample[]): WindowMetrics {
  const n = samples.length;
  const okLatencies = samples.filter((s) => s.ok).map((s) => s.latencyMs);
  let consecutiveFailures = 0;
  for (let i = n - 1; i >= 0 && !samples[i]!.ok; i--) consecutiveFailures++;
  return {
    samples: n,
    successRate: n === 0 ? 1 : okLatencies.length / n,
    p95: percentile(okLatencies, 95),
    consecutiveFailures,
  };
}
