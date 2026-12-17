import http from "node:http";
import type { FailureMode, ServiceId } from "@status-light/shared";
import { log } from "../log";
import { randInt, sleep } from "../util";

export type Handler = (req: http.IncomingMessage, body: unknown) => Promise<{ status: number; body: unknown }>;

/**
 * Общий класс «ломаемого» сервиса: отдельный HTTP-сервер на своём порту.
 * Режимы сбоя: healthy / slow / flaky / down (порт реально закрывается).
 */
export abstract class BaseService {
  readonly version = "1.0.0";
  mode: FailureMode = "healthy";
  booting = false;
  private server: http.Server | null = null;
  private startedAt = 0;
  private routes = new Map<string, Handler>();
  onChange: () => void = () => {};

  constructor(
    readonly id: ServiceId,
    readonly port: number,
  ) {}

  /** Базовая задержка обработки «полезного» запроса, мс. */
  protected abstract baseLatency(): number;

  /** Дополнительные поля в /health. */
  protected extraHealth(): Record<string, unknown> {
    return {};
  }

  protected route(method: "GET" | "POST", path: string, handler: Handler): void {
    this.routes.set(`${method} ${path}`, handler);
  }

  get listening(): boolean {
    return this.server?.listening ?? false;
  }

  async start(): Promise<void> {
    if (this.listening) return;
    const server = http.createServer((req, res) => void this.onRequest(req, res));
    server.keepAliveTimeout = 1000;
    await new Promise<void>((resolve, reject) => {
      server.once("error", reject);
      server.listen(this.port, "127.0.0.1", () => resolve());
    });
    this.server = server;
    this.startedAt = Date.now();
  }

  async stop(): Promise<void> {
    const server = this.server;
    if (!server) return;
    this.server = null;
    await new Promise<void>((resolve) => {
      server.close(() => resolve());
      server.closeAllConnections();
    });
  }

  async setMode(mode: FailureMode): Promise<void> {
    this.mode = mode;
    if (mode === "down") await this.stop();
    else await this.start();
    this.onChange();
  }

  /** «Перезапуск»: порт закрыт на время загрузки, потом сервис снова слушает. */
  async restart(bootMs: number): Promise<void> {
    this.booting = true;
    this.onChange();
    await this.stop();
    log("info", `${this.id}: boot ${Math.round(bootMs / 1000)}s`);
    await sleep(bootMs);
    this.mode = "healthy";
    await this.start();
    this.booting = false;
    log("info", `${this.id}: ready`);
    this.onChange();
  }

  private async onRequest(req: http.IncomingMessage, res: http.ServerResponse): Promise<void> {
    const send = (status: number, body: unknown) => {
      if (res.writableEnded || res.destroyed) return;
      const json = JSON.stringify(body);
      res.writeHead(status, { "content-type": "application/json", "content-length": Buffer.byteLength(json) });
      res.end(json);
    };
    try {
      if (this.mode === "slow") await sleep(randInt(600, 1200));
      if (this.mode === "flaky" && Math.random() < 0.5) return send(500, { ok: false, error: "flaky" });

      const path = (req.url ?? "/").split("?")[0] ?? "/";
      if (req.method === "GET" && path === "/health") {
        return send(200, { ok: true, uptimeMs: Date.now() - this.startedAt, version: this.version, ...this.extraHealth() });
      }
      const handler = this.routes.get(`${req.method} ${path}`);
      if (!handler) return send(404, { ok: false, error: "not found" });
      const body = req.method === "POST" ? await readJson(req) : undefined;
      await sleep(this.baseLatency());
      const r = await handler(req, body);
      send(r.status, r.body);
    } catch (e) {
      send(500, { ok: false, error: e instanceof Error ? e.message : "error" });
    }
  }
}

function readJson(req: http.IncomingMessage): Promise<unknown> {
  return new Promise((resolve) => {
    const chunks: Buffer[] = [];
    req.on("data", (c: Buffer) => chunks.push(c));
    req.on("end", () => {
      try {
        resolve(JSON.parse(Buffer.concat(chunks).toString("utf8") || "null"));
      } catch {
        resolve(null);
      }
    });
    req.on("error", () => resolve(null));
  });
}
