"use client";
import { useEffect, useRef, useState } from "react";
import { useApp } from "@/lib/store";
import { fmtTime } from "@/lib/texts";

/** Поток последних 100 строк лога: автопрокрутка, пауза при наведении. */
export function Logs() {
  const logs = useApp((s) => s.logs);
  const box = useRef<HTMLDivElement>(null);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    if (!paused && box.current) box.current.scrollTop = box.current.scrollHeight;
  }, [logs, paused]);

  return (
    <div className="logs-wrap">
      <div
        ref={box}
        className="logs"
        tabIndex={0}
        aria-label="Логи сервера"
        onMouseEnter={() => setPaused(true)}
        onMouseLeave={() => setPaused(false)}
        onFocus={() => setPaused(true)}
        onBlur={() => setPaused(false)}
      >
        {logs.map((l, i) => (
          <div key={`${l.at}-${i}`} className={`log log--${l.level}`}>
            <time>{fmtTime(l.at)}</time> {l.text}
          </div>
        ))}
      </div>
      {paused && <span className="logs__paused">пауза</span>}
    </div>
  );
}
