"use client";
import { POLE_R, STRIPES_BOTTOM, STRIPES_TOP } from "./Pole";
import { Sticker } from "./Sticker";
import type { StickerKind } from "./textures";

/** Наклейки на столбе, как на городском светофоре. Угол 0 — к зрителю. */
const LIST: { kind: StickerKind; y: number; angle: number; size: number }[] = [
  { kind: "star", y: 1.9, angle: -12, size: 0.72 },
  { kind: "bear", y: 0.47, angle: 8, size: 0.6 },
  { kind: "pixel", y: -0.52, angle: -8, size: 0.6 },
  { kind: "checker", y: -1.78, angle: -10, size: 0.56 },
  { kind: "goldStar", y: -2.2, angle: 30, size: 0.36 },
  { kind: "rainbow", y: -3.42, angle: -10, size: 0.78 },
];

export function Stickers() {
  return (
    <group>
      {LIST.map((s) => {
        const onStripes = s.y + s.size / 2 > STRIPES_TOP || s.y - s.size / 2 < STRIPES_BOTTOM;
        return <Sticker key={s.kind} {...s} radius={POLE_R + (onStripes ? 0.011 : 0.004)} />;
      })}
    </group>
  );
}
