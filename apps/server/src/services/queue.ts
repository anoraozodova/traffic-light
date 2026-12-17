import type { RequestEvent } from "@status-light/shared";
import { BaseService } from "./base";
import { request } from "../httpClient";
import { randInt } from "../util";

/** Очередь: POST /enqueue кладёт задачу и пишет её в db. */
export class QueueService extends BaseService {
  private jobs = 0;
  private pending = 0;
  onCall: (ev: RequestEvent) => void = () => {};

  constructor(port: number, dbPort: number) {
    super("queue", port);
    this.route("POST", "/enqueue", async () => {
      const id = ++this.jobs;
      const r = await request("POST", dbPort, "/insert", { timeoutMs: 1000, body: { job: id } });
      this.onCall({ from: "queue", to: "db", ok: r.ok, latencyMs: r.latencyMs, path: "main" });
      if (!r.ok) this.pending++;
      return { status: 202, body: { ok: true, id, persisted: r.ok } };
    });
  }

  protected baseLatency(): number {
    return randInt(3, 10);
  }

  protected extraHealth(): Record<string, unknown> {
    return { jobs: this.jobs, pending: this.pending };
  }
}
