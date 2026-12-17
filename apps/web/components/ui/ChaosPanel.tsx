"use client";
import { useEffect, useRef } from "react";
import { CHAOS_LABELS, CHAOS_MODES, SERVICE_IDS, type ServiceId } from "@status-light/shared";
import { breakService, healAll } from "@/lib/api";
import { useNow } from "@/lib/hooks";
import { useApp } from "@/lib/store";
import { NAMES } from "@/lib/texts";
import { statusClass, statusLabel } from "./ServiceCard";

interface Props {
  selected: ServiceId | null;
  onSelect: (id: ServiceId | null) => void;
}

/** Нижняя панель хаоса: 4 карточки с кнопками «Замедлить», «Сбоить», «Уронить». */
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
    if (broken.length >= maxBroken) return "Сначала дай системе восстановиться";
    if (cooldown > 0) return `Следующая попытка через ${Math.ceil(cooldown / 1000)} с`;
    return null;
  };

  const healReason = conn !== "open" ? "Нет связи" : cooldown > 0 ? `Через ${Math.ceil(cooldown / 1000)} с` : null;

  return (
    <section className="chaos" aria-label="Панель хаоса">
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
              <div className="chaos-card__head">
                <span className="chaos-card__icon" aria-hidden>
                  {NAMES[id].icon}
                </span>
                <div>
                  <div className="chaos-card__name">{NAMES[id].name}</div>
                  <div className={`chaos-card__status ${statusClass(svc)}`}>
                    <span className="dot" aria-hidden />
                    {statusLabel(svc)}
                  </div>
                </div>
              </div>
              <div className="chaos-card__buttons" role="group" aria-label={`Сломать: ${NAMES[id].name}`}>
                {CHAOS_MODES.map((mode) => (
                  <button
                    key={mode}
                    type="button"
                    className={`btn btn--${mode}`}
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
      {broken.length > 1 && (
        <button
          type="button"
          className="btn btn--heal"
          disabled={healReason !== null}
          title={healReason ?? undefined}
          onClick={() => void healAll()}
        >
          Починить всё{healReason ? ` · ${healReason}` : ""}
        </button>
      )}
    </section>
  );
}
