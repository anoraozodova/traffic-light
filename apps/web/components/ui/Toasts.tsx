"use client";
import { useApp } from "@/lib/store";

const LABEL = { warn: "Сбой", ok: "Восстановлено", info: "Событие" } as const;

/** Уведомления: всплывающий «шарик» из системного трея. */
export function Toasts() {
  const toasts = useApp((s) => s.toasts);
  return (
    <div className="toasts" role="status" aria-live="polite">
      {toasts.map((t) => (
        <div key={t.id} className={`toast toast--${t.tone}`}>
          <span className="toast__label">
            <span className="toast__icon" aria-hidden />
            {LABEL[t.tone]}
          </span>
          <span className="toast__text">{t.text}</span>
        </div>
      ))}
    </div>
  );
}
