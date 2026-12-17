"use client";
import { useApp } from "@/lib/store";

const LABEL = { warn: "Сбой", ok: "Восстановлено", info: "Событие" } as const;

/** Уведомления: строгие прямоугольные плашки с цветной меткой слева. */
export function Toasts() {
  const toasts = useApp((s) => s.toasts);
  return (
    <div className="toasts" role="status" aria-live="polite">
      {toasts.map((t) => (
        <div key={t.id} className={`toast toast--${t.tone}`}>
          <span className="toast__label">{LABEL[t.tone]}</span>
          <span className="toast__text">{t.text}</span>
        </div>
      ))}
    </div>
  );
}
