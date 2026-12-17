import type http from "node:http";
import { WebSocketServer, WebSocket } from "ws";
import type { LogLine, StateSnapshot, WsMessage } from "@status-light/shared";
import { publish, subscribe } from "../events";

const MAX_REQUESTS_PER_SEC = 20;
const MAX_BUFFERED = 1 << 20;

interface HubOptions {
  isAllowedOrigin: (origin: string | undefined) => boolean;
  snapshot: () => StateSnapshot;
  recentLogs: () => LogLine[];
}

/** WebSocket-рассылка всех событий шины + presence. */
export class Hub {
  private wss = new WebSocketServer({ noServer: true });
  private alive = new WeakSet<WebSocket>();
  private requestBudget = { second: 0, count: 0 };

  constructor(
    server: http.Server,
    private opts: HubOptions,
  ) {
    server.on("upgrade", (req, socket, head) => {
      const path = (req.url ?? "").split("?")[0];
      if (path !== "/ws" || !opts.isAllowedOrigin(req.headers.origin)) {
        socket.write("HTTP/1.1 403 Forbidden\r\n\r\n");
        socket.destroy();
        return;
      }
      this.wss.handleUpgrade(req, socket, head, (ws) => this.onConnection(ws));
    });

    subscribe((m) => this.onMessage(m));

    setInterval(() => publish("presence", { online: this.online() }), 5000);
    setInterval(() => {
      for (const ws of this.wss.clients) {
        if (!this.alive.has(ws)) {
          ws.terminate();
          continue;
        }
        this.alive.delete(ws);
        ws.ping();
      }
    }, 30_000);
  }

  online(): number {
    return this.wss.clients.size;
  }

  private onConnection(ws: WebSocket): void {
    this.alive.add(ws);
    ws.on("pong", () => this.alive.add(ws));
    ws.on("error", () => ws.terminate());
    const snap: WsMessage = { type: "snapshot", data: this.opts.snapshot(), at: Date.now() };
    ws.send(JSON.stringify(snap));
    for (const l of this.opts.recentLogs()) {
      ws.send(JSON.stringify({ type: "log", data: { level: l.level, text: l.text }, at: l.at } satisfies WsMessage));
    }
    publish("presence", { online: this.online() });
    ws.on("close", () => publish("presence", { online: this.online() }));
  }

  private onMessage(m: WsMessage): void {
    if (m.type === "request" && !this.sampleRequest(m.at)) return;
    const raw = JSON.stringify(m);
    for (const ws of this.wss.clients) {
      if (ws.readyState === WebSocket.OPEN && ws.bufferedAmount < MAX_BUFFERED) ws.send(raw);
    }
  }

  /** Не чаще 20 событий request в секунду. */
  private sampleRequest(at: number): boolean {
    const sec = Math.floor(at / 1000);
    if (sec !== this.requestBudget.second) this.requestBudget = { second: sec, count: 0 };
    return ++this.requestBudget.count <= MAX_REQUESTS_PER_SEC;
  }
}
