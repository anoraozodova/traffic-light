"use client";
import { SERVICE_IDS, type ServiceId } from "@status-light/shared";
import type { LampVisual } from "./anim";
import { RAINBOW } from "./textures";

const LENS: Record<ServiceId, string> = { api: "#ff2a3d", db: "#ffb21a", queue: "#1f8f47", cache: "#8a5cff" };
const NEON: Record<ServiceId, string> = { api: "#ffd6dc", db: "#fff2a8", queue: "#7dffa8", cache: "#ffffff" };

function Symbol({ id }: { id: ServiceId }) {
  const s = { fill: "none", stroke: NEON[id], strokeWidth: 3.2, strokeLinecap: "round" as const, strokeLinejoin: "round" as const };
  switch (id) {
    case "api":
      return <path {...s} d="M0,14 C-22,0 -16,-20 0,-8 C16,-20 22,0 0,14 Z" />;
    case "db":
      return (
        <g {...s}>
          <path d="M-15,2 Q0,20 15,2" />
          <path d="M-7,-12 v6 M7,-12 v6" strokeWidth={4.5} />
        </g>
      );
    case "queue":
      return (
        <g {...s}>
          {[0, 120, 240].map((a) => (
            <path key={a} transform={`rotate(${a})`} d="M0,0 C-10,-8 -10,-18 -4,-19 C-1,-19 0,-16 0,-14 C0,-16 1,-19 4,-19 C10,-18 10,-8 0,0 Z" fill="#0c4f26" />
          ))}
          <path d="M0,2 Q2,12 8,18" />
        </g>
      );
    case "cache":
      return null;
  }
}

/** 2D-фолбэк без WebGL: четыре «лампы» в тех же цветах. */
export function Fallback2D({ visuals }: { visuals: Record<ServiceId, LampVisual> }) {
  return (
    <div className="fallback2d" role="img" aria-label="Светофор: упрощённая версия без 3D">
      <svg viewBox="-110 -200 220 400">
        <defs>
          <clipPath id="fb-lens">
            <circle r="30" />
          </clipPath>
        </defs>
        <rect x="-16" y="-200" width="32" height="400" fill="#4b5566" />
        {SERVICE_IDS.map((id, i) => {
          const v = visuals[id];
          const x = i % 2 === 0 ? 40 : -40;
          const y = -120 + i * 75;
          const on = v.status === "UP" || v.booting;
          const cls = v.status === "DEGRADED" ? "fb-flicker" : "";
          return (
            <g key={id} transform={`translate(${x}, ${y})`}>
              <rect x="-42" y="-42" width="84" height="84" rx="12" fill="#2b2f38" stroke={v.status === "DOWN" ? "#ff2a3d" : "none"} strokeWidth="2" />
              <g className={cls} opacity={on ? 1 : v.status === "DEGRADED" ? 0.6 : 0.22}>
                {id === "cache" ? (
                  <g clipPath="url(#fb-lens)">
                    {RAINBOW.map((c, k) => (
                      <rect key={c} x="-30" y={-30 + k * 10} width="60" height="10" fill={c} />
                    ))}
                  </g>
                ) : (
                  <circle r="30" fill={LENS[id]} />
                )}
                <Symbol id={id} />
              </g>
            </g>
          );
        })}
      </svg>
    </div>
  );
}
