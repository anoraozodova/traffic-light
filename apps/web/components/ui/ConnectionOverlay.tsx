"use client";
import { useEffect, useState } from "react";
import { useApp } from "@/lib/store";

/** «Будим сервер…» при первом долгом подключении и плашка «нет связи» после обрыва. */
export function ConnectionOverlay() {
  const conn = useApp((s) => s.conn);
  const ever = useApp((s) => s.everConnected);
  const [slow, setSlow] = useState(false);

  useEffect(() => {
    if (ever) return;
    const t = setTimeout(() => setSlow(true), 2500);
    return () => clearTimeout(t);
  }, [ever]);

  if (conn === "open") return null;
  if (!ever) {
    if (!slow) return null;
    return (
      <div className="waking" role="status" aria-live="polite">
        <div className="waking__light" aria-hidden>
          <span />
          <span />
          <span />
          <span />
        </div>
        <p className="waking__title">Будим сервер…</p>
        <p className="waking__text">Бесплатный хостинг засыпает без посетителей. Первое пробуждение — до минуты.</p>
      </div>
    );
  }
  return (
    <div className="offline" role="status" aria-live="polite">
      Нет связи с сервером — переподключаемся…
    </div>
  );
}
