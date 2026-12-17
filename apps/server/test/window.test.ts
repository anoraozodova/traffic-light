import { describe, expect, it } from "vitest";
import { computeMetrics, percentile, pushSample, type Sample } from "../src/monitor/window";

const s = (ok: boolean, latencyMs = 10): Sample => ({ at: 0, ok, latencyMs });

describe("скользящее окно", () => {
  it("держит последние 10 проверок", () => {
    let w: Sample[] = [];
    for (let i = 0; i < 15; i++) w = pushSample(w, { at: i, ok: true, latencyMs: i });
    expect(w).toHaveLength(10);
    expect(w[0]!.at).toBe(5);
  });

  it("считает successRate, p95 и неудачи подряд", () => {
    const m = computeMetrics([s(true, 10), s(true, 20), s(false), s(true, 500), s(false), s(false)]);
    expect(m.successRate).toBeCloseTo(0.5);
    expect(m.p95).toBe(500);
    expect(m.consecutiveFailures).toBe(2);
  });

  it("p95 по nearest-rank", () => {
    expect(percentile([1, 2, 3, 4, 5, 6, 7, 8, 9, 10], 95)).toBe(10);
    expect(percentile(Array.from({ length: 100 }, (_, i) => i + 1), 95)).toBe(95);
    expect(percentile([], 95)).toBeNull();
  });

  it("пустое окно — всё хорошо", () => {
    expect(computeMetrics([])).toEqual({ samples: 0, successRate: 1, p95: null, consecutiveFailures: 0 });
  });
});
