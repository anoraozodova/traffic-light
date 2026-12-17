"use client";
import type { MutableRefObject } from "react";
import type { LampAnim } from "../anim";
import { NeonTube } from "../NeonTube";

function arc(cx: number, cy: number, r: number, from: number, to: number, steps = 32): [number, number][] {
  return Array.from({ length: steps + 1 }, (_, i) => {
    const a = ((from + ((to - from) * i) / steps) * Math.PI) / 180;
    return [cx + Math.cos(a) * r, cy + Math.sin(a) * r];
  });
}

const MOUTH = arc(0, 0.06, 0.37, 200, 340);
const EYE_L: [number, number][] = [
  [-0.15, 0.12],
  [-0.15, 0.2],
  [-0.15, 0.28],
];
const EYE_R: [number, number][] = EYE_L.map(([x, y]) => [-x, y]);

export function Smile({ anim }: { anim: MutableRefObject<LampAnim> }) {
  const color = "#fff2a8";
  return (
    <group>
      <NeonTube points={MOUTH} radius={0.046} color={color} anim={anim} />
      <NeonTube points={EYE_L} radius={0.06} color={color} anim={anim} />
      <NeonTube points={EYE_R} radius={0.06} color={color} anim={anim} />
    </group>
  );
}
