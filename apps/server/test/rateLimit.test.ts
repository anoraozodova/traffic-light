import { describe, expect, it } from "vitest";
import { RateLimiter, takeToken } from "../src/chaos/rateLimit";
import { checkChaos, checkHeal } from "../src/chaos/chaos";

describe("token bucket", () => {
  it("1 действие в 10 секунд", () => {
    const a = takeToken(undefined, 0, 1, 10_000);
    expect(a.allowed).toBe(true);
    const b = takeToken(a.bucket, 4_000, 1, 10_000);
    expect(b.allowed).toBe(false);
    expect(b.retryAfterMs).toBe(6_000);
    const c = takeToken(b.bucket, 10_000, 1, 10_000);
    expect(c.allowed).toBe(true);
  });

  it("ключи независимы", () => {
    const rl = new RateLimiter(1, 10_000);
    expect(rl.take("a", 0).allowed).toBe(true);
    expect(rl.take("b", 0).allowed).toBe(true);
    expect(rl.take("a", 1).allowed).toBe(false);
  });
});

describe("ограничения хаоса", () => {
  it("нельзя ломать уже сломанный", () => {
    expect(checkChaos(["db"], "db")).toMatchObject({ ok: false, status: 409 });
  });
  it("не больше 2 сломанных", () => {
    expect(checkChaos(["db", "api"], "cache")).toMatchObject({ ok: false, status: 409 });
    expect(checkChaos(["db"], "cache")).toEqual({ ok: true });
  });
  it("«Починить всё» — только если сломано больше одного", () => {
    expect(checkHeal(["db"]).ok).toBe(false);
    expect(checkHeal(["db", "api"]).ok).toBe(true);
  });
});
