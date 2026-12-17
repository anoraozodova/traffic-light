"use client";
import type { MutableRefObject } from "react";
import type { LampAnim } from "../anim";
import { NeonTube } from "../NeonTube";
import { RAINBOW } from "../textures";

const R = 0.6;
const BARS = RAINBOW.map((color, i) => {
  const y = R * (1 - ((i + 0.5) * 2) / RAINBOW.length) * 0.92;
  const half = Math.sqrt(Math.max(0, R * R - y * y)) * 0.78;
  const pts: [number, number][] = [
    [-half, y],
    [0, y],
    [half, y],
  ];
  // Светлый оттенок цвета полосы
  return { pts, color: lighten(color, 0.35) };
});

function lighten(hex: string, k: number): string {
  const n = parseInt(hex.slice(1), 16);
  const ch = (s: number) => Math.round(((n >> s) & 255) + (255 - ((n >> s) & 255)) * k);
  return `rgb(${ch(16)},${ch(8)},${ch(0)})`;
}

export function Rainbow({ anim }: { anim: MutableRefObject<LampAnim> }) {
  return (
    <group>
      {BARS.map((b, i) => (
        <NeonTube key={i} points={b.pts} radius={0.024} color={b.color} anim={anim} glow={2.4} />
      ))}
    </group>
  );
}
