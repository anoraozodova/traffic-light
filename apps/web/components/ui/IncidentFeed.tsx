"use client";
import { useState } from "react";
import type { Incident } from "@status-light/shared";
import { useApp } from "@/lib/store";
import { CAUSE_TEXT, fmtMs, fmtTime, NAMES } from "@/lib/texts";
import { Bulb, WinTitle } from "./Win";

function IncidentCard({ inc }: { inc: Incident }) {
  const open = !inc.resolvedAt;
  const dur = inc.resolvedAt ? Date.parse(inc.resolvedAt) - Date.parse(inc.startedAt) : null;
  return (
    <li className={`incident ${open ? "is-open" : ""}`}>
      <div className="incident__head">
        <span className={`incident__mark st-${inc.worstStatus.toLowerCase()}`}>
          <Bulb />
        </span>
        <strong>{NAMES[inc.service].name}</strong>
        <span className={`incident__status st-${inc.worstStatus.toLowerCase()}`}>{inc.worstStatus}</span>
        <span className="incident__state">{open ? "идёт" : `за ${fmtMs(dur)}`}</span>
      </div>
      <div className="incident__cause">{CAUSE_TEXT[inc.cause]}</div>
      <ol className="timeline">
        {inc.timeline.map((t, i) => (
          <li key={i}>
            <time>{fmtTime(t.at)}</time>
            <span>{t.text}</span>
          </li>
        ))}
      </ol>
    </li>
  );
}

/** Лента инцидентов с MTTD/MTTR наверху. */
export function IncidentFeed() {
  const incidents = useApp((s) => s.incidents);
  const mttd = useApp((s) => s.mttdMs);
  const mttr = useApp((s) => s.mttrMs);
  const [expanded, setExpanded] = useState(false);
  const active = incidents.filter((i) => !i.resolvedAt).length;

  return (
    <aside className={`feed win ${expanded ? "is-expanded" : ""}`} aria-label="Инциденты">
      <WinTitle>Инциденты{active ? ` (${active})` : ""}</WinTitle>
      <button type="button" className="feed__toggle" aria-expanded={expanded} onClick={() => setExpanded((v) => !v)}>
        Инциденты{active ? ` · ${active} активн.` : ""}
      </button>
      <div className="feed__body win__body">
        <div className="feed__metrics">
          <div className="metric">
            <span className="metric__label" title="Среднее время от сбоя до обнаружения">
              MTTD
            </span>
            <span className="metric__value">{fmtMs(mttd)}</span>
          </div>
          <div className="metric">
            <span className="metric__label" title="Среднее время от обнаружения до восстановления">
              MTTR
            </span>
            <span className="metric__value">{fmtMs(mttr)}</span>
          </div>
        </div>
        {incidents.length === 0 ? (
          <p className="feed__empty">Инцидентов нет. Сломайте любой сервис — здесь появится запись с таймлайном.</p>
        ) : (
          <ul className="feed__list">
            {incidents.slice(0, 20).map((i) => (
              <IncidentCard key={i._id} inc={i} />
            ))}
          </ul>
        )}
      </div>
    </aside>
  );
}
