import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { CHAOS_MODES, SERVICE_IDS } from "@status-light/shared";
import type { Chaos } from "../chaos/chaos";

const chaosBody = z.object({
  service: z.enum(SERVICE_IDS),
  mode: z.enum(CHAOS_MODES),
});

export interface RouteDeps {
  chaos: Chaos;
  snapshot: () => unknown;
  incidents: (limit: number) => Promise<unknown>;
}

export function registerRoutes(app: FastifyInstance, deps: RouteDeps): void {
  app.get("/healthz", async () => ({ ok: true, uptimeS: Math.round(process.uptime()) }));

  app.get("/api/state", async () => deps.snapshot());

  app.get("/api/incidents", async (req) => {
    const q = z.object({ limit: z.coerce.number().int().min(1).max(50).default(20) }).safeParse(req.query);
    return deps.incidents(q.success ? q.data.limit : 20);
  });

  app.post("/api/chaos", async (req, reply) => {
    const parsed = chaosBody.safeParse(req.body);
    if (!parsed.success) return reply.code(400).send({ error: "Неверный запрос: нужны service и mode" });
    const r = await deps.chaos.apply(req.ip, parsed.data.service, parsed.data.mode);
    if (!r.ok) return reply.code(r.status).send({ error: r.error, retryAfterMs: r.retryAfterMs });
    return { ok: true };
  });

  app.post("/api/heal", async (req, reply) => {
    const r = await deps.chaos.healAll(req.ip);
    if (!r.ok) return reply.code(r.status).send({ error: r.error, retryAfterMs: r.retryAfterMs });
    return { ok: true };
  });
}
