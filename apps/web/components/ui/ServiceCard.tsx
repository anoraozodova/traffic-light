"use client";
import type { ServiceId, ServiceState } from "@status-light/shared";
import { NAMES, STATUS_TEXT } from "@/lib/texts";
import { Sparkle } from "./Sparkle";

export function statusLabel(s: ServiceState | undefined): string {
  if (!s) return "нет данных";
  if (s.booting) return "перезапуск…";
  return STATUS_TEXT[s.status];
}

export function statusClass(s: ServiceState | undefined): string {
  if (!s) return "st-off";
  if (s.booting) return "st-boot";
  return `st-${s.status.toLowerCase()}`;
}

/** Всплывающая подпись у лампы при наведении — в стиле постера, без рамки. */
export function ServiceCard({ id, state }: { id: ServiceId; state: ServiceState | undefined }) {
  const m = state?.metrics;
  return (
    <div className="hover-card" style={{ ["--accent" as string]: NAMES[id].color }}>
      <span className={`hover-card__status ${statusClass(state)}`}>
        <Sparkle size={9} />
        {statusLabel(state)}
      </span>
      <div className="hover-card__name">{NAMES[id].name}</div>
      <div className="hover-card__metrics">
        p95 {m?.p95 != null ? `${m.p95} мс` : "—"} · ok {m ? `${Math.round(m.successRate * 100)}%` : "—"}
      </div>
      {state && state.reason !== "ok" && <p className="hover-card__reason">{state.reason}</p>}
      <p className="hover-card__hint">нажми, чтобы сломать</p>
    </div>
  );
}
