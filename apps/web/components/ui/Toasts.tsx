"use client";
import { useApp } from "@/lib/store";
import { Sparkle } from "./Sparkle";

const LABEL = { warn: "Сбой", ok: "Восстановлено", info: "Событие" } as const;

/** Уведомления: подпись в тумане, как на постере. */
export function Toasts() {
  const toasts = useApp((s) => s.toasts);
  return (
    <div className="toasts" role="status" aria-live="polite">
      {toasts.map((t) => (
        <div key={t.id} className={`toast toast--${t.tone}`}>
          <span className="toast__label">
            <Sparkle size={9} />
            {LABEL[t.tone]}
          </span>
          <span className="toast__text">{t.text}</span>
        </div>
      ))}
    </div>
  );
}
