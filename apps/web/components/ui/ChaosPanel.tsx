"use client";
import { useEffect, useRef } from "react";
import { CHAOS_LABELS, CHAOS_MODES, SERVICE_IDS, type ServiceId } from "@status-light/shared";
import { breakService, healAll } from "@/lib/api";
import { useNow } from "@/lib/hooks";
import { useApp } from "@/lib/store";
import { NAMES } from "@/lib/texts";
import { statusClass, statusLabel } from "./ServiceCard";
import { Bulb, WinTitle } from "./Win";

interface Props {
  selected: ServiceId | null;
  onSelect: (id: ServiceId | null) => void;
}

/** Окно «Панель хаоса»: 4 группы с кнопками «Замедлить», «Сбоить», «Уронить». */
export function ChaosPanel({ selected, onSelect }: Props) {
  const snap = useApp((s) => s.snapshot);
  const conn = useApp((s) => s.conn);
  const cooldownUntil = useApp((s) => s.cooldownUntil);
  const now = useNow(250);
  const cooldown = Math.max(0, cooldownUntil - now);
  const broken = snap?.broken ?? [];
  const maxBroken = snap?.limits.maxBroken ?? 2;
  const refs = useRef<Partial<Record<ServiceId, HTMLDivElement | null>>>({});

  useEffect(() => {
    if (!selected) return;
    const el = refs.current[selected];
    el?.scrollIntoView({ behavior: "smooth", block: "nearest", inline: "center" });
    el?.querySelector<HTMLButtonElement>("button:not([disabled])")?.focus({ preventScroll: true });
  }, [selected]);

  const reasonFor = (id: ServiceId): string | null => {
    if (conn !== "open" || !snap) return "Нет связи с сервером";
    if (broken.includes(id)) {
      const ends = snap.services[id].chaosEndsAt;
      const left = ends ? Math.max(0, Math.ceil((ends - now) / 1000)) : null;
      return left ? `Уже сломан — сам починится через ${left} с` : "Уже сломан — ждём восстановления";
    }
    if (broken.length >= maxBroken) return "Лимит: не больше двух сбоев одновременно";
    if (cooldown > 0) return `Следующая попытка через ${Math.ceil(cooldown / 1000)} с`;
    return null;
  };

  const healReason = conn !== "open" ? "Нет связи" : cooldown > 0 ? `Через ${Math.ceil(cooldown / 1000)} с` : null;

  return (
    <section className="chaos win" aria-label="Панель хаоса">
      <WinTitle>Панель хаоса — сломай любой сервис</WinTitle>
      <div className="chaos__cards">
        {SERVICE_IDS.map((id) => {
          const svc = snap?.services[id];
          const reason = reasonFor(id);
          const hintId = `chaos-hint-${id}`;
          return (
            <div
              key={id}
              ref={(el) => {
                refs.current[id] = el;
              }}
              className={`chaos-card ${selected === id ? "is-selected" : ""}`}
              style={{ ["--accent" as string]: NAMES[id].color }}
              onClick={() => onSelect(id)}
            >
              <div className="chaos-card__top">
                <span className="chaos-card__idx">{String(SERVICE_IDS.indexOf(id) + 1).padStart(2, "0")}</span>
                <span className={`chaos-card__status ${statusClass(svc)}`}>
                  <Bulb />
                  {statusLabel(svc)}
                </span>
              </div>
              <div className="chaos-card__name">{NAMES[id].name}</div>
              <div className="chaos-card__metrics">
                p95 {svc?.metrics.p95 != null ? `${svc.metrics.p95} мс` : "—"} · ok{" "}
                {svc ? `${Math.round(svc.metrics.successRate * 100)}%` : "—"}
              </div>
              <div className="chaos-card__actions" role="group" aria-label={`Сломать: ${NAMES[id].name}`}>
                {CHAOS_MODES.map((mode) => (
                  <button
                    key={mode}
                    type="button"
                    className={`xp-btn chaos-act chaos-act--${mode}`}
                    disabled={reason !== null}
                    title={reason ?? undefined}
                    aria-describedby={reason ? hintId : undefined}
                    onClick={(e) => {
                      e.stopPropagation();
                      void breakService(id, mode);
                    }}
                  >
                    {CHAOS_LABELS[mode]}
                  </button>
                ))}
              </div>
              <p id={hintId} className="chaos-card__hint">
                {reason ?? "\u00a0"}
              </p>
            </div>
          );
        })}
      </div>
      <div className="win__status">
        <span>
          Сломано: {broken.length} из {maxBroken}
        </span>
        <span>{conn === "open" ? "Подключено" : "Нет связи"}</span>
        {broken.length > 1 && (
          <button
            type="button"
            className="xp-btn chaos-act--heal"
            disabled={healReason !== null}
            title={healReason ?? undefined}
            onClick={() => void healAll()}
          >
            Починить всё{healReason ? ` · ${healReason}` : ""}
          </button>
        )}
      </div>
    </section>
  );
}
