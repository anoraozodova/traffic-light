import { describe, expect, it } from "vitest";
import type { BreakerState } from "@status-light/shared";
import { CircuitBreaker, DEFAULT_BREAKER } from "../src/resilience/circuitBreaker";
import { shouldRestart } from "../src/resilience/healer";

function make() {
  let t = 0;
  const changes: BreakerState[] = [];
  const b = new CircuitBreaker(DEFAULT_BREAKER, () => t, (s) => changes.push(s));
  return { b, changes, advance: (ms: number) => (t += ms) };
}

describe("circuit breaker", () => {
  it("closed → open после 5 ошибок подряд", () => {
    const { b } = make();
    for (let i = 0; i < 4; i++) b.onFailure();
    expect(b.state).toBe("closed");
    b.onFailure();
    expect(b.state).toBe("open");
    expect(b.canRequest()).toBe(false);
  });

  it("closed → open при 50% ошибок за последние 20 вызовов", () => {
    const { b } = make();
    for (let i = 0; i < 20; i++) {
      if (i % 2 === 0) b.onSuccess();
      else b.onFailure();
    }
    expect(b.state).toBe("open");
  });

  it("единичные ошибки среди успехов не открывают", () => {
    const { b } = make();
    for (let i = 0; i < 40; i++) {
      if (i % 4 === 0) b.onFailure();
      else b.onSuccess();
    }
    expect(b.state).toBe("closed");
  });

  it("open → half-open через 8 с, пропускает ровно 1 пробный запрос", () => {
    const { b, advance } = make();
    for (let i = 0; i < 5; i++) b.onFailure();
    advance(7999);
    expect(b.canRequest()).toBe(false);
    advance(1);
    expect(b.canRequest()).toBe(true);
    expect(b.state).toBe("half-open");
    expect(b.canRequest()).toBe(false);
  });

  it("half-open: успех → closed", () => {
    const { b, advance, changes } = make();
    for (let i = 0; i < 5; i++) b.onFailure();
    advance(8000);
    b.canRequest();
    b.onSuccess();
    expect(b.state).toBe("closed");
    expect(changes).toEqual(["open", "half-open", "closed"]);
  });

  it("half-open: ошибка → снова open на 8 с", () => {
    const { b, advance } = make();
    for (let i = 0; i < 5; i++) b.onFailure();
    advance(8000);
    b.canRequest();
    b.onFailure();
    expect(b.state).toBe("open");
    advance(4000);
    expect(b.canRequest()).toBe(false);
    advance(4000);
    expect(b.canRequest()).toBe(true);
  });
});

describe("healer", () => {
  const base = { status: "DOWN", downForMs: 16_000, booting: false, sinceLastRestartMs: Infinity };
  it("перезапускает после 15 с в DOWN", () => {
    expect(shouldRestart(base)).toBe(true);
    expect(shouldRestart({ ...base, downForMs: 14_000 })).toBe(false);
  });
  it("не трогает загружающийся или недавно перезапущенный сервис", () => {
    expect(shouldRestart({ ...base, booting: true })).toBe(false);
    expect(shouldRestart({ ...base, sinceLastRestartMs: 5000 })).toBe(false);
  });
  it("не трогает DEGRADED", () => {
    expect(shouldRestart({ ...base, status: "DEGRADED" })).toBe(false);
  });
});
