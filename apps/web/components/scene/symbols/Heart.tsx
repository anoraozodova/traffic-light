"use client";
import type { MutableRefObject } from "react";
import type { LampAnim } from "../anim";
import { NeonTube } from "../NeonTube";

/** Классическая параметрическая кривая сердца. */
export function heartPoints(scale: number, steps = 64): [number, number][] {
  const pts: [number, number][] = [];
  for (let i = 0; i < steps; i++) {
    const t = (i / steps) * Math.PI * 2;
    const x = 16 * Math.sin(t) ** 3;
    const y = 13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t);
    pts.push([x * scale, (y + 2.5) * scale]);
  }
  return pts;
}

const POINTS = heartPoints(0.027);

export function Heart({ anim }: { anim: MutableRefObject<LampAnim> }) {
  return <NeonTube points={POINTS} closed radius={0.042} color="#ffd6dc" anim={anim} />;
}
