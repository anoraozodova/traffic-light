import type { ChaosMode, IncidentCause, ServiceId, Status } from "@status-light/shared";

export const NAMES: Record<ServiceId, { name: string; acc: string; restored: string; icon: string; color: string }> = {
  api: { name: "API", acc: "API", restored: "API восстановлен", icon: "❤️", color: "#ff2a3d" },
  db: { name: "База данных", acc: "базу", restored: "База восстановлена", icon: "🙂", color: "#ffb21a" },
  queue: { name: "Очередь", acc: "очередь", restored: "Очередь восстановлена", icon: "☘️", color: "#1f8f47" },
  cache: { name: "Кэш", acc: "кэш", restored: "Кэш восстановлен", icon: "🌈", color: "#8a5cff" },
};

export const STATUS_TEXT: Record<Status, string> = { UP: "работает", DEGRADED: "тормозит", DOWN: "упал" };

export const CHAOS_VERB: Record<ChaosMode, string> = { slow: "замедлил", flaky: "заставил сбоить", down: "уронил" };

export const CAUSE_TEXT: Record<IncidentCause, string> = {
  "chaos:down": "хаос: падение",
  "chaos:slow": "хаос: замедление",
  "chaos:flaky": "хаос: сбои",
  dependency: "зависимость",
  unknown: "причина не ясна",
};

export function fmtMs(ms: number | null | undefined): string {
  if (ms === null || ms === undefined) return "—";
  if (ms < 1000) return `${ms} мс`;
  const s = ms / 1000;
  return s < 60 ? `${s.toFixed(s < 10 ? 1 : 0)} с` : `${Math.floor(s / 60)} мин ${Math.round(s % 60)} с`;
}

export function fmtTime(iso: string | number): string {
  return new Date(iso).toLocaleTimeString("ru-RU", { hour: "2-digit", minute: "2-digit", second: "2-digit" });
}
