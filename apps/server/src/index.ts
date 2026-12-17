import Fastify from "fastify";
import { config } from "./config";

const app = Fastify({ logger: false, trustProxy: true });
app.get("/healthz", async () => ({ ok: true }));

await app.listen({ port: config.port, host: "0.0.0.0" });
console.log(`server: http://localhost:${config.port}`);
