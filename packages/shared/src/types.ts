// Общие типы и константы для фронта и бэка.

export const SERVICE_IDS = ["api", "db", "queue", "cache"] as const;
export type ServiceId = (typeof SERVICE_IDS)[number];

export const CHAOS_MODES = ["slow", "flaky", "down"] as const;
export type ChaosMode = (typeof CHAOS_MODES)[number];
export type FailureMode = "healthy" | ChaosMode;

export type Status = "UP" | "DEGRADED" | "DOWN";
export type BreakerState = "closed" | "open" | "half-open";
export type LogLevel = "info" | "warn" | "error";

export const SERVICE_META: Record<ServiceId, { name: string; symbol: string; color: string }> = {
  api: { name: "API", symbol: "Сердце", color: "#ff2a3d" },
  db: { name: "База данных", symbol: "Смайлик", color: "#ffb21a" },
  queue: { name: "Очередь", symbol: "Клевер", color: "#1f8f47" },
  cache: { name: "Кэш", symbol: "Радуга", color: "#8a5cff" },
};

export const CHAOS_LABELS: Record<ChaosMode, string> = {
  slow: "Замедлить",
  flaky: "Сбоить",
  down: "Уронить",
};

/** Метрики скользящего окна по последним проверкам. */
export interface WindowMetrics {
  samples: number;
  successRate: number;
  p95: number | null;
  consecutiveFailures: number;
}

export interface ProbePoint {
  at: number;
  ok: boolean;
  latencyMs: number;
}

export interface ServiceState {
  id: ServiceId;
  status: Status;
  reason: string;
  mode: FailureMode;
  booting: boolean;
  /** Когда сбой, вызванный хаосом, закончится сам (epoch ms). */
  chaosEndsAt: number | null;
  metrics: WindowMetrics;
  /** Последние проверки (для спарклайнов). */
  history: ProbePoint[];
}

export interface StateSnapshot {
  services: Record<ServiceId, ServiceState>;
  breaker: BreakerState;
  broken: ServiceId[];
  online: number;
  serverTime: number;
  limits: {
    chaosCooldownMs: number;
    maxBroken: number;
  };
}

export type IncidentCause = "chaos:down" | "chaos:slow" | "chaos:flaky" | "dependency" | "unknown";

export interface IncidentTimelineEntry {
  at: string;
  text: string;
}

export interface Incident {
  _id: string;
  service: ServiceId;
  cause: IncidentCause;
  startedAt: string;
  detectedAt?: string;
  resolvedAt?: string;
  worstStatus: "DEGRADED" | "DOWN";
  timeline: IncidentTimelineEntry[];
}

export interface IncidentsResponse {
  incidents: Incident[];
  mttdMs: number | null;
  mttrMs: number | null;
}

export interface LogLine {
  at: number;
  level: LogLevel;
  text: string;
}

export interface ProbeEvent {
  service: ServiceId;
  ok: boolean;
  latencyMs: number;
}

export type NodeId = ServiceId | "visitors" | "monitor" | "healer";

export interface RequestEvent {
  from: NodeId;
  to: NodeId;
  ok: boolean;
  latencyMs: number;
  path: "main" | "fallback";
}

export interface StatusEvent {
  service: ServiceId;
  from: Status;
  to: Status;
  reason: string;
}

export interface ChaosEvent {
  service: ServiceId | "all";
  mode: ChaosMode | "heal";
}

export interface WsPayloads {
  snapshot: StateSnapshot;
  probe: ProbeEvent;
  request: RequestEvent;
  status: StatusEvent;
  breaker: { state: BreakerState };
  chaos: ChaosEvent;
  incident: Incident;
  log: { level: LogLevel; text: string };
  presence: { online: number };
  service: ServiceState;
}

export type WsType = keyof WsPayloads;

export type WsMessage = {
  [K in WsType]: { type: K; data: WsPayloads[K]; at: number };
}[WsType];

export interface ChaosRequest {
  service: ServiceId;
  mode: ChaosMode;
}

export interface ApiError {
  error: string;
  retryAfterMs?: number;
}
