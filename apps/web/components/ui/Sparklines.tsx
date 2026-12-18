"use client";
import { SERVICE_IDS, type StateSnapshot } from "@status-light/shared";
import { NAMES } from "@/lib/texts";
import { Sparkle } from "./Sparkle";

const W = 150;
const H = 34;

/** Спарклайн задержки проверок за последнюю минуту + доля успешных. */
export function Sparklines({ snap }: { snap: StateSnapshot | null }) {
  return (
    <div className="sparks">
      {SERVICE_IDS.map((id) => {
        const h = snap?.services[id].history ?? [];
        const max = Math.max(400, ...h.map((p) => p.latencyMs));
        const x = (i: number) => (h.length <= 1 ? W : (i / (h.length - 1)) * W);
        const y = (ms: number) => H - 2 - (Math.min(ms, max) / max) * (H - 4);
        const okPts = h.map((p, i) => `${x(i).toFixed(1)},${y(p.ok ? p.latencyMs : max).toFixed(1)}`).join(" ");
        const ok = h.filter((p) => p.ok).length;
        const rate = h.length ? Math.round((ok / h.length) * 100) : null;
        const last = h[h.length - 1];
        return (
          <div key={id} className="spark">
            <div className="spark__name">
              <span style={{ color: NAMES[id].color, display: "inline-flex" }}>
                <Sparkle size={10} />
              </span>
              {NAMES[id].name}
            </div>
            <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} aria-hidden>
              <line x1="0" x2={W} y1={y(400)} y2={y(400)} stroke="#d98a00" strokeDasharray="2 3" strokeWidth="1" opacity="0.6" />
              <polyline points={okPts} fill="none" stroke={NAMES[id].color} strokeWidth="1.8" strokeLinejoin="round" />
              {h.map((p, i) => (!p.ok ? <circle key={i} cx={x(i)} cy={y(max)} r="2.4" fill="#e0283a" /> : null))}
            </svg>
            <div className="spark__nums">
              <span>{last ? (last.ok ? `${last.latencyMs} мс` : "нет ответа") : "—"}</span>
              <span className={rate !== null && rate < 90 ? "is-bad" : ""}>{rate === null ? "—" : `${rate}% ок`}</span>
            </div>
          </div>
        );
      })}
      <p className="sparks__note">Пунктир — порог 400 мс (p95 выше него = «тормозит»).</p>
    </div>
  );
}
