"use client";
import { useApp } from "@/lib/store";
import { Sparkle } from "./Sparkle";

export function Header({ hood, onHood }: { hood: boolean; onHood: () => void }) {
  const online = useApp((s) => s.snapshot?.online ?? 0);
  const conn = useApp((s) => s.conn);
  return (
    <>
      <header className="brand">
        <h1>Status Light</h1>
        <span aria-hidden>|</span>
        <span>4 сервиса</span>
        <span aria-hidden>|</span>
        <span>SRE-демо</span>
      </header>
      <div className="topbar">
        <span className={`online ${conn === "open" ? "" : "is-off"}`}>
          <Sparkle size={9} />
          {conn === "open" ? `онлайн: ${online}` : "нет связи"}
        </span>
        <button type="button" className="link-btn" aria-pressed={hood} onClick={onHood}>
          {hood ? "Закрыть" : "Под капотом"}
        </button>
      </div>
    </>
  );
}
