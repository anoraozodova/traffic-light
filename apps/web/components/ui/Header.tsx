"use client";
import { useApp } from "@/lib/store";

export function Header({ hood, onHood }: { hood: boolean; onHood: () => void }) {
  const online = useApp((s) => s.snapshot?.online ?? 0);
  const conn = useApp((s) => s.conn);
  return (
    <>
      <header className="brand">
        <h1>
          Status
          <br />
          Light
        </h1>
        <p>Каждая лампа — живой сервис. Сломай любой и посмотри, как система справится.</p>
      </header>
      <div className="topbar">
        <span className={`online ${conn === "open" ? "" : "is-off"}`}>
          <span className="dot" aria-hidden />
          {conn === "open" ? `онлайн: ${online}` : "нет связи"}
        </span>
        <button type="button" className="btn btn--hood" aria-pressed={hood} onClick={onHood}>
          {hood ? "Закрыть" : "Под капотом"}
        </button>
      </div>
    </>
  );
}
