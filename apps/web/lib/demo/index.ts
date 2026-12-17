import type { ChaosMode, ChaosResult, ServiceId, WsMessage } from "@status-light/shared";
import { DemoEngine } from "./engine";

/** Демо включается при сборке с NEXT_PUBLIC_DEMO=1 (статическая версия без бэкенда). */
export const DEMO = process.env.NEXT_PUBLIC_DEMO === "1";

let engine: DemoEngine | null = null;

export function startDemo(onMessage: (m: WsMessage) => void): () => void {
  engine = new DemoEngine(onMessage);
  engine.start();
  return () => {
    engine?.stop();
    engine = null;
  };
}

export function demoChaos(service: ServiceId, mode: ChaosMode): ChaosResult {
  return engine ? engine.apply(service, mode) : { ok: false, status: 409, error: "Демо ещё не запущено" };
}

export function demoHeal(): ChaosResult {
  return engine ? engine.healAll() : { ok: false, status: 409, error: "Демо ещё не запущено" };
}
