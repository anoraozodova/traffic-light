import * as THREE from "three";

let stripe: THREE.CanvasTexture | null = null;

/** Диагональные предупреждающие полосы жёлтый/чёрный. */
export function stripeTexture(): THREE.CanvasTexture {
  if (stripe) return stripe;
  const size = 256;
  const c = document.createElement("canvas");
  c.width = c.height = size;
  const g = c.getContext("2d")!;
  g.fillStyle = "#f5c400";
  g.fillRect(0, 0, size, size);
  g.fillStyle = "#141414";
  const w = size / 4;
  for (let i = -2; i < 4; i++) {
    g.beginPath();
    g.moveTo(i * 2 * w, size);
    g.lineTo(i * 2 * w + w, size);
    g.lineTo(i * 2 * w + w + size, 0);
    g.lineTo(i * 2 * w + size, 0);
    g.closePath();
    g.fill();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 4;
  stripe = t;
  return t;
}

export const RAINBOW = ["#ff3b4e", "#ff8a1f", "#ffe03a", "#3ee07a", "#3aa8ff", "#9a5cff"];

let rainbow: THREE.CanvasTexture | null = null;

/** Вертикальный градиент из 6 цветов для линзы-радуги. */
export function rainbowTexture(): THREE.CanvasTexture {
  if (rainbow) return rainbow;
  const c = document.createElement("canvas");
  c.width = 16;
  c.height = 256;
  const g = c.getContext("2d")!;
  const grad = g.createLinearGradient(0, 0, 0, 256);
  RAINBOW.forEach((col, i) => {
    grad.addColorStop(i / 6 + 0.02, col);
    grad.addColorStop((i + 1) / 6 - 0.02, col);
  });
  g.fillStyle = grad;
  g.fillRect(0, 0, 16, 256);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  rainbow = t;
  return t;
}

let bg: THREE.CanvasTexture | null = null;

/** Светлый серо-лавандовый фон с градиентом к верху. */
export function backgroundTexture(): THREE.CanvasTexture {
  if (bg) return bg;
  const c = document.createElement("canvas");
  c.width = 4;
  c.height = 512;
  const g = c.getContext("2d")!;
  const grad = g.createLinearGradient(0, 0, 0, 512);
  grad.addColorStop(0, "#f6f6fa");
  grad.addColorStop(1, "#e9eaf2");
  g.fillStyle = grad;
  g.fillRect(0, 0, 4, 512);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  bg = t;
  return t;
}
