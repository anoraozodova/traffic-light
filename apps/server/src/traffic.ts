import { request } from "./httpClient";
import { publish } from "./events";
import type { Services } from "./services";
import { randInt } from "./util";

/** Фоновая нагрузка: 5–10 rps на api /work и 1–2 rps на queue /enqueue. */
export function startTraffic(s: Services): () => void {
  let stopped = false;

  const loop = (rpsMin: number, rpsMax: number, fire: () => Promise<void>) => {
    const tick = () => {
      if (stopped) return;
      void fire();
      setTimeout(tick, 1000 / randInt(rpsMin, rpsMax));
    };
    tick();
  };

  loop(5, 10, async () => {
    const r = await request("GET", s.api.port, "/work", { timeoutMs: 3000 });
    publish("request", { from: "visitors", to: "api", ok: r.ok, latencyMs: r.latencyMs, path: "main" });
  });
  loop(1, 2, async () => {
    const r = await request("POST", s.queue.port, "/enqueue", { timeoutMs: 3000, body: {} });
    publish("request", { from: "visitors", to: "queue", ok: r.ok, latencyMs: r.latencyMs, path: "main" });
  });

  return () => {
    stopped = true;
  };
}
