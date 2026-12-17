"use client";
import type { MutableRefObject } from "react";
import type { LampAnim } from "../anim";

/**
 * У кэша символа нет: светится вся линза радужными полосами из светодиодов
 * (см. lensTexture с rainbowBands). Компонент оставлен для единообразия.
 */
export function Rainbow(_props: { anim: MutableRefObject<LampAnim> }) {
  return null;
}
