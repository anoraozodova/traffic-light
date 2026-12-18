"use client";
import { useEffect, useRef } from "react";
import { useReducedMotion } from "@/lib/hooks";
import { useApp } from "@/lib/store";
import { Diagram } from "./Diagram";
import { Logs } from "./Logs";
import { WinTitle } from "./Win";
import { Sparklines } from "./Sparklines";

const HOW = [
  ["Проверки каждые 2 с", "Монитор шлёт настоящий HTTP-запрос GET /health каждому сервису с таймаутом 1,5 с."],
  ["Окно из 10 проверок", "По последним 10 результатам считаются доля успешных, p95 задержки и неудачи подряд."],
  ["Гистерезис", "Хуже — сразу; обратно в «работает» — только после 3 здоровых проверок подряд, чтобы лампа не мигала на границе."],
  ["Circuit breaker", "5 ошибок подряд или 50% из 20 — API перестаёт ходить в базу и отвечает из кэша. Через 8 с — один пробный запрос."],
  ["Автовосстановление", "Сбой сам заканчивается через 20–40 с. Если сервис лежит дольше 15 с, healer перезапускает его (загрузка 3 с)."],
  ["Лимиты", "Одно действие в 10 с с одного адреса и не больше 2 сломанных сервисов сразу — чтобы демо не превратилось в хаос."],
] as const;

export function UnderTheHood({ open, onClose }: { open: boolean; onClose: () => void }) {
  const snap = useApp((s) => s.snapshot);
  const reducedMotion = useReducedMotion();
  const heading = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    if (!open) return;
    heading.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  return (
    <aside className={`hood win ${open ? "is-open" : ""}`} aria-label="Под капотом" aria-hidden={!open} inert={!open}>
      <WinTitle onClose={onClose} closeLabel="Закрыть панель «Под капотом»">Status Light — сведения о системе</WinTitle>
      <div className="hood__scroll">
        <div className="hood__head">
          <h2 ref={heading} tabIndex={-1}>
            Под капотом
          </h2>
        </div>
        {open && (
          <>
            <section>
              <h3>Живая схема</h3>
              <Diagram snap={snap} reducedMotion={reducedMotion} />
              <ul className="legend">
                <li><span className="lg lg--ok" /> успешный запрос</li>
                <li><span className="lg lg--fail" /> ошибка</li>
                <li><span className="lg lg--fb" /> через кэш</li>
                <li><span className="lg lg--probe" /> проверка монитора</li>
              </ul>
            </section>
            <section>
              <h3>Задержка за минуту</h3>
              <Sparklines snap={snap} />
            </section>
            <section>
              <h3>Логи</h3>
              <Logs />
            </section>
            <section>
              <h3>Как это работает</h3>
              <ol className="how">
                {HOW.map(([t, d]) => (
                  <li key={t}>
                    <strong>{t}.</strong> {d}
                  </li>
                ))}
              </ol>
            </section>
          </>
        )}
      </div>
    </aside>
  );
}
