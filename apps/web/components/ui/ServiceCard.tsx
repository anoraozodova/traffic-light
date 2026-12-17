"use client";
import type { ServiceId, ServiceState } from "@status-light/shared";
import { NAMES, STATUS_TEXT } from "@/lib/texts";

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

/** Всплывающая карточка сервиса при наведении на лампу. */
export function ServiceCard({ id, state }: { id: ServiceId; state: ServiceState | undefined }) {
  const m = state?.metrics;
  return (
    <div className="hover-card">
      <div className="hover-card__head">
        <span className="led" style={{ ["--c" as string]: NAMES[id].color }} aria-hidden />
        <strong>{NAMES[id].name}</strong>
        <span className={`chip ${statusClass(state)}`}>{statusLabel(state)}</span>
      </div>
      <dl>
        <div>
          <dt>p95</dt>
          <dd>{m?.p95 != null ? `${m.p95} мс` : "—"}</dd>
        </div>
        <div>
          <dt>успешных</dt>
          <dd>{m ? `${Math.round(m.successRate * 100)}%` : "—"}</dd>
        </div>
      </dl>
      {state && state.reason !== "ok" && <p className="hover-card__reason">{state.reason}</p>}
      <p className="hover-card__hint">Нажми, чтобы сломать</p>
    </div>
  );
}
