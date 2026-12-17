import { describe, expect, it } from "vitest";
import type { Incident } from "@status-light/shared";
import { computeStats, MemoryIncidentStore, MAX_INCIDENTS } from "../src/incidents/store";

const inc = (i: number, extra: Partial<Incident> = {}): Incident => ({
  _id: `id${i}`,
  service: "db",
  cause: "chaos:down",
  startedAt: new Date(1_000_000 + i * 1000).toISOString(),
  worstStatus: "DOWN",
  timeline: [],
  ...extra,
});

describe("инциденты", () => {
  it("MTTD и MTTR", () => {
    const t = (s: number) => new Date(s * 1000).toISOString();
    const stats = computeStats([
      { ...inc(1), startedAt: t(0), detectedAt: t(4), resolvedAt: t(24) },
      { ...inc(2), startedAt: t(100), detectedAt: t(106), resolvedAt: t(136) },
      { ...inc(3), startedAt: t(200) },
    ]);
    expect(stats).toEqual({ mttdMs: 5000, mttrMs: 25000 });
  });

  it("память: обновление по _id и не больше 50 записей", async () => {
    const store = new MemoryIncidentStore();
    for (let i = 0; i < 60; i++) await store.save(inc(i));
    await store.save(inc(59, { resolvedAt: "x" }));
    const list = await store.list(100);
    expect(list).toHaveLength(MAX_INCIDENTS);
    expect(list[0]).toMatchObject({ _id: "id59", resolvedAt: "x" });
  });
});
