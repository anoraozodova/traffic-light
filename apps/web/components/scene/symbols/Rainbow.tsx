"use client";
import type { MutableRefObject } from "react";
import type { LampAnim } from "../anim";
import { NeonTube } from "../NeonTube";
import { RAINBOW } from "../textures";

function lighten(hex: string, k: number): string {
  const n = parseInt(hex.slice(1), 16);
  const ch = (s: number) => Math.round(((n >> s) & 255) + (255 - ((n >> s) & 255)) * k);
  return `rgb(${ch(16)},${ch(8)},${ch(0)})`;
}

/** Радуга из 6 неоновых дуг — как остальные символы, светится только контур. */
const ARCS = RAINBOW.map((color, i) => {
  const r = 0.5 - i * 0.058;
  const pts: [number, number][] = Array.from({ length: 33 }, (_, j) => {
    const a = (Math.PI * j) / 32;
    return [Math.cos(a) * r, Math.sin(a) * r - 0.2];
  });
  return { pts, color: lighten(color, 0.25) };
});

export function Rainbow({ anim }: { anim: MutableRefObject<LampAnim> }) {
  return (
    <group>
      {ARCS.map((b, i) => (
        <NeonTube key={i} points={b.pts} radius={0.024} color={b.color} anim={anim} glow={2.2} />
      ))}
    </group>
  );
}
