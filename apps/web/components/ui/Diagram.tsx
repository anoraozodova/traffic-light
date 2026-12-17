"use client";
import { useEffect, useRef } from "react";
import type { BreakerState, NodeId, ServiceId, StateSnapshot } from "@status-light/shared";
import { packets, type Packet } from "@/lib/store";

type Pt = { x: number; y: number };
const NODES: Record<NodeId, Pt & { label: string }> = {
  visitors: { x: 56, y: 150, label: "Посетители" },
  api: { x: 196, y: 92, label: "API" },
  queue: { x: 196, y: 214, label: "Очередь" },
  cache: { x: 346, y: 40, label: "Кэш" },
  db: { x: 346, y: 150, label: "DB" },
  monitor: { x: 486, y: 150, label: "Монитор" },
  healer: { x: 486, y: 262, label: "Healer" },
};

type EdgeKey = `${NodeId}>${NodeId}`;
interface Edge {
  from: NodeId;
  to: NodeId;
  kind: "dep" | "fallback" | "probe" | "watch";
  bend?: number;
}

const EDGES: Edge[] = [
  { from: "visitors", to: "api", kind: "dep" },
  { from: "visitors", to: "queue", kind: "dep" },
  { from: "api", to: "db", kind: "dep" },
  { from: "api", to: "cache", kind: "fallback" },
  { from: "queue", to: "db", kind: "dep" },
  { from: "monitor", to: "db", kind: "probe" },
  { from: "monitor", to: "cache", kind: "probe", bend: -30 },
  { from: "monitor", to: "api", kind: "probe", bend: 70 },
  { from: "monitor", to: "queue", kind: "probe", bend: -70 },
  { from: "healer", to: "monitor", kind: "watch" },
];

function pathD(e: Edge): string {
  const a = NODES[e.from];
  const b = NODES[e.to];
  if (!e.bend) return `M${a.x},${a.y} L${b.x},${b.y}`;
  const mx = (a.x + b.x) / 2;
  const my = (a.y + b.y) / 2;
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len = Math.hypot(dx, dy) || 1;
  return `M${a.x},${a.y} Q${mx + (-dy / len) * e.bend},${my + (dx / len) * e.bend} ${b.x},${b.y}`;
}

const MAX_PACKETS = 60;
const BREAKER_STYLE: Record<BreakerState, { stroke: string; dash?: string; label: string }> = {
  closed: { stroke: "#9aa0ae", label: "closed" },
  open: { stroke: "#e0283a", dash: "5 7", label: "open" },
  "half-open": { stroke: "#e0a100", dash: "2 4", label: "half-open" },
};

const statusColor = (s: StateSnapshot | null, id: ServiceId) => {
  const svc = s?.services[id];
  if (!svc) return "#9aa0ae";
  if (svc.booting) return "#5b61ff";
  return svc.status === "UP" ? "#1f9d55" : svc.status === "DEGRADED" ? "#d98a00" : "#e0283a";
};

interface Live {
  el: SVGCircleElement;
  path: SVGPathElement;
  start: number;
  dur: number;
  /** Участок пути между краями узлов. */
  from: number;
  to: number;
}

/** Живая схема: узлы, зависимости и бегущие «пакеты». */
export function Diagram({ snap, reducedMotion }: { snap: StateSnapshot | null; reducedMotion: boolean }) {
  const paths = useRef<Partial<Record<EdgeKey, SVGPathElement | null>>>({});
  const layer = useRef<SVGGElement>(null);
  const live = useRef<Live[]>([]);

  useEffect(() => {
    const NS = "http://www.w3.org/2000/svg";
    let raf = 0;

    const spawn = (p: Packet) => {
      const g = layer.current;
      if (!g || live.current.length >= MAX_PACKETS) return;
      const d = p.data;
      const key: EdgeKey = p.kind === "probe" ? `monitor>${p.data.service}` : `${p.data.from}>${p.data.to}`;
      const path = paths.current[key];
      if (!path) return;
      const el = document.createElementNS(NS, "circle");
      el.setAttribute("r", p.kind === "probe" ? "3" : "4");
      const fallback = p.kind === "request" && p.data.path === "fallback";
      el.setAttribute("fill", !d.ok ? "#e0283a" : fallback ? "#8a5cff" : p.kind === "probe" ? "#5b61ff" : "#1f9d55");
      if (fallback) {
        el.setAttribute("fill", "#fff");
        el.setAttribute("stroke", "#8a5cff");
        el.setAttribute("stroke-width", "2");
        el.setAttribute("stroke-dasharray", "2 2");
      }
      el.setAttribute("cx", "-20");
      g.appendChild(el);
      const len = path.getTotalLength();
      const pad = Math.min(48, len * 0.3); // не прятать пакет под прямоугольником узла
      const item = { el, path, start: performance.now(), dur: reducedMotion ? 400 : 500 + Math.min(d.latencyMs, 1500) / 2, from: pad, to: len - pad };
      if (reducedMotion) {
        const pt = path.getPointAtLength(len / 2);
        el.setAttribute("cx", String(pt.x));
        el.setAttribute("cy", String(pt.y));
      }
      live.current.push(item);
    };

    const tick = (now: number) => {
      live.current = live.current.filter((p) => {
        const k = (now - p.start) / p.dur;
        if (k >= 1) {
          p.el.remove();
          return false;
        }
        if (!reducedMotion) {
          const pt = p.path.getPointAtLength(p.from + (p.to - p.from) * k);
          p.el.setAttribute("cx", String(pt.x));
          p.el.setAttribute("cy", String(pt.y));
        } else {
          p.el.setAttribute("opacity", String(1 - k));
        }
        return true;
      });
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    const unsub = packets.subscribe(spawn);
    return () => {
      unsub();
      cancelAnimationFrame(raf);
      live.current.forEach((p) => p.el.remove());
      live.current = [];
    };
  }, [reducedMotion]);

  const breaker = BREAKER_STYLE[snap?.breaker ?? "closed"];
  const healing = snap ? Object.values(snap.services).some((s) => s.booting) : false;
  const apiDb = { a: NODES.api, b: NODES.db };

  return (
    <svg className="diagram" viewBox="0 0 540 300" role="img" aria-label="Схема сервисов и зависимостей">
      <defs>
        <marker id="arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
          <path d="M0,0 L10,5 L0,10 z" fill="#9aa0ae" />
        </marker>
      </defs>
      {EDGES.map((e) => {
        const key = `${e.from}>${e.to}` as EdgeKey;
        const isBreaker = key === "api>db";
        const stroke = isBreaker ? breaker.stroke : e.kind === "probe" || e.kind === "watch" ? "#c5c9d4" : "#9aa0ae";
        const dash = isBreaker ? breaker.dash : e.kind === "fallback" ? "6 5" : e.kind === "probe" ? "1 4" : e.kind === "watch" ? "3 3" : undefined;
        return (
          <path
            key={key}
            ref={(el) => {
              paths.current[key] = el;
            }}
            d={pathD(e)}
            fill="none"
            stroke={stroke}
            strokeWidth={isBreaker ? 2.5 : e.kind === "probe" ? 1.2 : 1.8}
            strokeDasharray={dash}
          />
        );
      })}
      {/* «разрыв» линии api → db, когда breaker открыт */}
      {snap?.breaker === "open" && (
        <g transform={`translate(${(apiDb.a.x + apiDb.b.x) / 2}, ${(apiDb.a.y + apiDb.b.y) / 2})`}>
          <circle r="9" fill="#fff" stroke="#e0283a" strokeWidth="2" />
          <path d="M-4,-4 L4,4 M4,-4 L-4,4" stroke="#e0283a" strokeWidth="2" />
        </g>
      )}
      <text x={(apiDb.a.x + apiDb.b.x) / 2 + 12} y={(apiDb.a.y + apiDb.b.y) / 2 - 12} className="diagram__edge-label" fill={breaker.stroke}>
        breaker: {breaker.label}
      </text>
      <text x={(NODES.api.x + NODES.cache.x) / 2 - 78} y={(NODES.api.y + NODES.cache.y) / 2 - 4} className="diagram__edge-label">
        запасной путь
      </text>
      <g ref={layer} />
      {(Object.keys(NODES) as NodeId[]).map((id) => {
        const n = NODES[id];
        const isSvc = id === "api" || id === "db" || id === "queue" || id === "cache";
        const color = isSvc ? statusColor(snap, id) : id === "healer" && healing ? "#5b61ff" : "#15161b";
        return (
          <g key={id} transform={`translate(${n.x}, ${n.y})`} className="diagram__node">
            <rect x={-46} y={-17} width={92} height={34} rx={10} fill="#fff" stroke={color} strokeWidth={isSvc || (id === "healer" && healing) ? 2 : 1} />
            {isSvc && <circle cx={-32} cy={0} r={4.5} fill={color} />}
            <text x={isSvc ? 6 : 0} y={4.5} textAnchor="middle">
              {n.label}
            </text>
          </g>
        );
      })}
    </svg>
  );
}
