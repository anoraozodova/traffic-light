import { BaseService } from "./base";
import { randInt } from "../util";

/** Кэш: отвечает за 2–8 мс, хранит последний удачный ответ db. */
export class CacheService extends BaseService {
  private value: unknown = null;
  private cachedAt = 0;

  constructor(port: number) {
    super("cache", port);
    this.route("GET", "/get", async () =>
      this.value === null
        ? { status: 404, body: { ok: false, error: "empty" } }
        : { status: 200, body: { ok: true, value: this.value, cachedAt: this.cachedAt } },
    );
    this.route("POST", "/set", async (_req, body) => {
      this.value = body;
      this.cachedAt = Date.now();
      return { status: 200, body: { ok: true } };
    });
  }

  protected baseLatency(): number {
    return randInt(2, 8);
  }
}
