import type { Status } from "@status-light/shared";

/** Изменяемое состояние анимации лампы — читается в useFrame без ререндеров. */
export interface LampAnim {
  /** 0..1 — яркость символа и линзы. */
  intensity: number;
  /** 0..1 — какая часть неоновой трубки «прорисована» (перезапуск). */
  progress: number;
  /** 0..1 — вспышка в конце загрузки. */
  flash: number;
}

export type LampStatus = Status | "OFFLINE";

export interface LampVisual {
  status: LampStatus;
  booting: boolean;
}

/** Гладкий 1D-шум (value noise) — для мерцания «плохого контакта». */
export function makeNoise(seed: number) {
  const r = (i: number) => {
    const x = Math.sin(i * 127.1 + seed * 311.7) * 43758.5453;
    return x - Math.floor(x);
  };
  return (t: number) => {
    const i = Math.floor(t);
    const f = t - i;
    const u = f * f * (3 - 2 * f);
    return r(i) * (1 - u) + r(i + 1) * u;
  };
}

/** Экспоненциальное сглаживание, независимое от FPS. */
export const damp = (current: number, target: number, tau: number, dt: number) =>
  current + (target - current) * (1 - Math.exp(-dt / tau));
