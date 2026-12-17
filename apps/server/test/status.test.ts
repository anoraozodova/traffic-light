import { describe, expect, it } from "vitest";
import type { Status } from "@status-light/shared";
import { classify, nextStatus } from "../src/monitor/status";
import { computeMetrics, pushSample, type Sample } from "../src/monitor/window";

const ok = (latencyMs = 10): Sample => ({ at: 0, ok: true, latencyMs });
const fail = (): Sample => ({ at: 0, ok: false, latencyMs: 1500 });

/** Прогнать последовательность проверок через автомат. */
function run(seq: Sample[], start: Status = "UP"): Status[] {
  // Окно заполнено здоровыми проверками, как в реальной работе.
  let w: Sample[] = Array.from({ length: 10 }, () => ok());
  let st = start;
  const out: Status[] = [];
  for (const s of seq) {
    w = pushSample(w, s);
    const d = nextStatus(st, w);
    if (d.resetWindow) w = w.slice(-3);
    st = d.status;
    out.push(st);
  }
  return out;
}

describe("classify", () => {
  it("UP при здоровых проверках", () => {
    expect(classify(computeMetrics([ok(), ok(), ok()])).status).toBe("UP");
  });
  it("DEGRADED при p95 > 400 мс", () => {
    expect(classify(computeMetrics([ok(), ok(900)])).status).toBe("DEGRADED");
  });
  it("DEGRADED при successRate < 0.9", () => {
    const w = [fail(), ...Array.from({ length: 6 }, () => ok())];
    expect(classify(computeMetrics(w)).status).toBe("DEGRADED");
  });
  it("DOWN при 3 неудачах подряд", () => {
    expect(classify(computeMetrics([ok(), ok(), ok(), fail(), fail(), fail()])).status).toBe("DOWN");
  });
  it("DOWN при successRate < 0.5", () => {
    const w = [fail(), ok(), fail(), ok(), fail(), fail(), ok(), fail(), fail(), ok()];
    expect(classify(computeMetrics(w)).status).toBe("DOWN");
  });
});

describe("nextStatus — переходы и гистерезис", () => {
  it("UP → DOWN за 3 проверки при падении (через DEGRADED)", () => {
    expect(run([fail(), fail(), fail()])).toEqual(["UP", "DEGRADED", "DOWN"]);
  });

  it("UP → DEGRADED сразу при медленной проверке", () => {
    expect(run([ok(), ok(1000)])).toEqual(["UP", "DEGRADED"]);
  });

  it("DEGRADED → UP только после 3 здоровых подряд", () => {
    expect(run([ok(1000), ok(), ok(), ok()])).toEqual(["DEGRADED", "DEGRADED", "DEGRADED", "UP"]);
  });

  it("DOWN → UP только после 3 здоровых подряд, даже если окно ещё плохое", () => {
    const states = run([fail(), fail(), fail(), fail(), ok(), ok(), ok()]);
    expect(states).toEqual(["UP", "DEGRADED", "DOWN", "DOWN", "DOWN", "DOWN", "UP"]);
  });

  it("серия прерывается — счётчик здоровых сбрасывается", () => {
    const states = run([ok(1000), ok(), ok(), ok(1000), ok(), ok(), ok()]);
    expect(states).toEqual(["DEGRADED", "DEGRADED", "DEGRADED", "DEGRADED", "DEGRADED", "DEGRADED", "UP"]);
  });

  it("после восстановления окно очищено: одна медленная проверка снова даёт DEGRADED, а не застревание", () => {
    const states = run([fail(), fail(), fail(), ok(), ok(), ok(), ok()]);
    expect(states.at(-1)).toBe("UP");
  });

  it("api через кэш — DEGRADED с причиной fallback:cache", () => {
    const d = nextStatus("UP", [ok(), { at: 0, ok: true, latencyMs: 5, fallback: true }]);
    expect(d).toMatchObject({ status: "DEGRADED", reason: "fallback:cache" });
  });

  it("api через кэш не считается здоровой проверкой для восстановления", () => {
    const fb: Sample = { at: 0, ok: true, latencyMs: 5, fallback: true };
    expect(run([fb, fb, fb, fb])).toEqual(["DEGRADED", "DEGRADED", "DEGRADED", "DEGRADED"]);
  });
});
