import Fastify from "fastify";
import cors from "@fastify/cors";
import { SERVICE_IDS, type ServiceId, type ServiceState, type StateSnapshot } from "@status-light/shared";
import { config } from "./config";
import { createServices, serviceList } from "./services";
import { startTraffic } from "./traffic";
import { Chaos, CHAOS_COOLDOWN_MS, MAX_BROKEN } from "./chaos/chaos";
import { registerRoutes } from "./http/routes";
import { publish } from "./events";
import { log, recentLogs } from "./log";
import { Monitor } from "./monitor/prober";
import { CircuitBreaker, DEFAULT_BREAKER } from "./resilience/circuitBreaker";
import { Healer } from "./resilience/healer";
import { Hub } from "./realtime/hub";
import { computeStats, createIncidentStore, MAX_INCIDENTS } from "./incidents/store";
import { IncidentTracker } from "./incidents/tracker";

// 1. Сервисы на внутренних портах
const services = createServices();
for (const s of serviceList(services)) await s.start();
services.api.onCall = (ev) => publish("request", ev);
services.queue.onCall = (ev) => publish("request", ev);

// 2. Хаос, монитор, breaker, healer
const chaos = new Chaos(services);
const monitor = new Monitor(services);
const breaker = new CircuitBreaker(DEFAULT_BREAKER, Date.now, (state) => {
  log(state === "closed" ? "info" : "warn", `breaker api→db: ${state}`);
  publish("breaker", { state });
});
services.api.gate = breaker;
const healer = new Healer(services, monitor, chaos);

// 3. Инциденты
const store = await createIncidentStore(config.mongoUri);
const tracker = new IncidentTracker(store, (id) => chaos.broken().includes(id));
healer.onRestart = (id) => tracker.onRestart(id);

function serviceState(id: ServiceId): ServiceState {
  const s = services[id];
  return { id, mode: s.mode, booting: s.booting, chaosEndsAt: chaos.endsAt(id), ...monitor.view(id) };
}

let hub: Hub | null = null;
function snapshot(): StateSnapshot {
  return {
    services: Object.fromEntries(SERVICE_IDS.map((id) => [id, serviceState(id)])) as Record<ServiceId, ServiceState>,
    breaker: breaker.state,
    broken: chaos.broken(),
    online: hub?.online() ?? 0,
    serverTime: Date.now(),
    limits: { chaosCooldownMs: CHAOS_COOLDOWN_MS, maxBroken: MAX_BROKEN },
  };
}

for (const s of serviceList(services)) s.onChange = () => publish("service", serviceState(s.id));
monitor.onProbed = (id) => publish("service", serviceState(id));

// 4. HTTP + WebSocket
const isAllowedOrigin = (origin: string | undefined) => !origin || config.webOrigins.includes(origin);
const app = Fastify({ logger: false, trustProxy: true });
await app.register(cors, { origin: config.webOrigins });
registerRoutes(app, {
  chaos,
  snapshot,
  incidents: async (limit) => {
    const all = await store.list(MAX_INCIDENTS);
    return { incidents: all.slice(0, limit), ...computeStats(all) };
  },
});
hub = new Hub(app.server, { isAllowedOrigin, snapshot, recentLogs });

tracker.start();
monitor.start();
healer.start();
startTraffic(services);

await app.listen({ port: config.port, host: "0.0.0.0" });
log("info", `server: слушаю :${config.port}, инциденты: ${store.kind}`);
console.log(`server: http://localhost:${config.port} (incidents: ${store.kind})`);

const shutdown = async () => {
  await app.close();
  process.exit(0);
};
process.on("SIGTERM", () => void shutdown());
process.on("SIGINT", () => void shutdown());
