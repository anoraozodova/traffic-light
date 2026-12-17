import type { ApiError, ChaosMode, ServiceId } from "@status-light/shared";
import { API_URL } from "./config";
import { store } from "./store";

async function post(path: string, body?: unknown): Promise<void> {
  try {
    const r = await fetch(`${API_URL}${path}`, {
      method: "POST",
      headers: body ? { "content-type": "application/json" } : undefined,
      body: body ? JSON.stringify(body) : undefined,
    });
    const limits = store.get().snapshot?.limits.chaosCooldownMs ?? 10_000;
    if (r.ok) {
      store.set({ cooldownUntil: Date.now() + limits });
      return;
    }
    const err = (await r.json().catch(() => ({ error: "Ошибка сервера" }))) as ApiError;
    if (r.status === 429 && err.retryAfterMs) store.set({ cooldownUntil: Date.now() + err.retryAfterMs });
    store.toast(err.error, "warn");
  } catch {
    store.toast("Сервер недоступен", "warn");
  }
}

export const breakService = (service: ServiceId, mode: ChaosMode) => post("/api/chaos", { service, mode });
export const healAll = () => post("/api/heal");
