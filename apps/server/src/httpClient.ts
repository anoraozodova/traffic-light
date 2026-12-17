import http from "node:http";

export interface HttpResult {
  ok: boolean;
  status: number;
  latencyMs: number;
  body?: unknown;
  error?: string;
}

interface Options {
  timeoutMs: number;
  body?: unknown;
}

/**
 * Настоящий HTTP-запрос к внутреннему сервису через localhost.
 * Без keep-alive: закрытый порт сразу даёт ECONNREFUSED.
 */
export function request(method: "GET" | "POST", port: number, path: string, opts: Options): Promise<HttpResult> {
  const started = performance.now();
  const payload = opts.body === undefined ? undefined : JSON.stringify(opts.body);
  return new Promise((resolve) => {
    let settled = false;
    const done = (r: Omit<HttpResult, "latencyMs">) => {
      if (settled) return;
      settled = true;
      resolve({ ...r, latencyMs: Math.round(performance.now() - started) });
    };
    const req = http.request(
      {
        host: "127.0.0.1",
        port,
        path,
        method,
        agent: false,
        headers: payload
          ? { "content-type": "application/json", "content-length": Buffer.byteLength(payload) }
          : undefined,
      },
      (res) => {
        const chunks: Buffer[] = [];
        res.on("data", (c: Buffer) => chunks.push(c));
        res.on("end", () => {
          const status = res.statusCode ?? 0;
          let body: unknown;
          try {
            body = JSON.parse(Buffer.concat(chunks).toString("utf8"));
          } catch {
            body = undefined;
          }
          done({ ok: status >= 200 && status < 300, status, body, error: status >= 300 ? `HTTP ${status}` : undefined });
        });
        res.on("error", (e) => done({ ok: false, status: 0, error: e.message }));
      },
    );
    req.setTimeout(opts.timeoutMs, () => {
      req.destroy(new Error("timeout"));
    });
    req.on("error", (e: NodeJS.ErrnoException) => done({ ok: false, status: 0, error: e.code ?? e.message }));
    if (payload) req.write(payload);
    req.end();
  });
}
