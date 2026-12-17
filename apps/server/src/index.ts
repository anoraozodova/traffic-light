import Fastify from "fastify";
import cors from "@fastify/cors";
import { config } from "./config";
import { createServices, serviceList } from "./services";
import { startTraffic } from "./traffic";
import { Chaos } from "./chaos/chaos";
import { registerRoutes } from "./http/routes";
import { publish } from "./events";
import { log } from "./log";
import { Monitor } from "./monitor/prober";
import { CircuitBreaker, DEFAULT_BREAKER } from "./resilience/circuitBreaker";
import { Healer } from "./resilience/healer";

const services = createServices();
for (const s of serviceList(services)) await s.start();
services.api.onCall = (ev) => publish("request", ev);
services.queue.onCall = (ev) => publish("request", ev);
startTraffic(services);

const chaos = new Chaos(services);
const monitor = new Monitor(services);
monitor.start();

const breaker = new CircuitBreaker(DEFAULT_BREAKER, Date.now, (state) => {
  log(state === "closed" ? "info" : "warn", `breaker api→db: ${state}`);
  publish("breaker", { state });
});
services.api.gate = breaker;

const healer = new Healer(services, monitor, chaos);
healer.start();

const app = Fastify({ logger: false, trustProxy: true });
await app.register(cors, { origin: config.webOrigin });
registerRoutes(app, {
  chaos,
  snapshot: () => ({
    services: serviceList(services).map((s) => ({ id: s.id, mode: s.mode, listening: s.listening, ...monitor.view(s.id) })),
    broken: chaos.broken(),
    breaker: breaker.state,
  }),
  incidents: async () => ({ incidents: [], mttdMs: null, mttrMs: null }),
});

await app.listen({ port: config.port, host: "0.0.0.0" });
log("info", `server: слушаю :${config.port}`);
console.log(`server: http://localhost:${config.port}`);
