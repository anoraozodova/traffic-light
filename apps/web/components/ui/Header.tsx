"use client";
import { useApp } from "@/lib/store";

export function Header({ hood, onHood }: { hood: boolean; onHood: () => void }) {
  const online = useApp((s) => s.snapshot?.online ?? 0);
  const conn = useApp((s) => s.conn);
  return (
    <>
      <header className="brand">
        <h1>Status Light</h1>
        <span>4 сервиса · SRE-демо</span>
      </header>
      <div className="topbar">
        <span className={`online ${conn === "open" ? "" : "is-off"}`}>
          {conn === "open" ? (
            <>
              Сейчас на сайте:
              <span className="counter">{String(online).padStart(5, "0")}</span>
            </>
          ) : (
            "нет связи"
          )}
        </span>
        <button type="button" className="xp-btn" aria-pressed={hood} onClick={onHood}>
          {hood ? "Закрыть" : "Под капотом"}
        </button>
      </div>
    </>
  );
}
