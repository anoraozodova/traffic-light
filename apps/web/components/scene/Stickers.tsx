"use client";
import { POLE_R, STRIPES_BOTTOM, STRIPES_TOP } from "./Pole";
import { Sticker } from "./Sticker";
import type { StickerKind } from "./textures";

/** Наклейки на столбе, как на городском светофоре. Угол 0 — к зрителю. */
const LIST: { kind: StickerKind; y: number; angle: number; size: number }[] = [
  { kind: "star", y: 1.92, angle: -14, size: 0.46 },
  { kind: "bear", y: 0.48, angle: 10, size: 0.42 },
  { kind: "pixel", y: -1.16, angle: -10, size: 0.44 },
  { kind: "goldStar", y: -1.72, angle: 22, size: 0.26 },
  { kind: "checker", y: -2.08, angle: -8, size: 0.38 },
  { kind: "rainbow", y: -3.34, angle: -12, size: 0.52 },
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
