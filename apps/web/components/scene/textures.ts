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

function hex(c: string): [number, number, number] {
  const n = parseInt(c.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
const mix = (a: string, b: string, k: number) => {
  const x = hex(a);
  const y = hex(b);
  return `rgb(${x.map((v, i) => Math.round(v + (y[i]! - v) * k)).join(",")})`;
};

const lensCache = new Map<string, THREE.CanvasTexture>();

/**
 * Линза из множества светодиодов: приглушённый фон с глубокой тенью к краю
 * и сетка ярких точек поверх. Для радуги — 6 полос.
 */
export function lensTexture(color: string, rainbowBands = false, matte = false): THREE.CanvasTexture {
  const key = `${rainbowBands ? "rainbow" : color}|${matte ? "m" : "g"}`;
  const hit = lensCache.get(key);
  if (hit) return hit;
  const S = 512;
  const c = document.createElement("canvas");
  c.width = c.height = S;
  const g = c.getContext("2d")!;

  // 1) основа: цвет без засветки, тёмнее к краю
  if (rainbowBands) {
    const lg = g.createLinearGradient(0, 0, 0, S);
    RAINBOW.forEach((col, i) => {
      lg.addColorStop(i / 6 + 0.02, mix(col, "#000000", 0.35));
      lg.addColorStop((i + 1) / 6 - 0.02, mix(col, "#000000", 0.35));
    });
    g.fillStyle = lg;
  } else {
    const r = g.createRadialGradient(S * 0.47, S * 0.45, 0, S / 2, S / 2, S / 2);
    r.addColorStop(0, mix(color, "#000000", 0.42));
    r.addColorStop(0.55, mix(color, "#000000", 0.55));
    r.addColorStop(1, mix(color, "#000000", 0.8));
    g.fillStyle = r;
  }
  g.fillRect(0, 0, S, S);

  // 2) светодиоды: шахматная сетка точек, к краю тускнеют
  const step = S / 26;
  const dotR = step * 0.36;
  for (let row = 0; row * step * 0.87 < S + step; row++) {
    const y = row * step * 0.87;
    const off = row % 2 ? step / 2 : 0;
    for (let x = off; x < S + step; x += step) {
      const d = Math.hypot(x - S / 2, y - S / 2) / (S / 2);
      if (d > 1.02) continue;
      const fall = Math.max(0, 1 - d * d * 0.75);
      const base = rainbowBands ? RAINBOW[Math.min(5, Math.floor((y / S) * 6))]! : color;
      const dot = g.createRadialGradient(x, y, 0, x, y, dotR);
      dot.addColorStop(0, mix(base, "#ffffff", 0.3 * fall + 0.08));
      dot.addColorStop(0.55, mix(base, "#000000", 0.15));
      dot.addColorStop(1, "rgba(0,0,0,0)");
      g.globalAlpha = (matte ? 0.45 : 0.95) * (0.35 + 0.65 * fall);
      g.fillStyle = dot;
      g.fillRect(x - dotR, y - dotR, dotR * 2, dotR * 2);
    }
  }
  g.globalAlpha = 1;

  // 3) внутренняя тень у края (линза утоплена в козырёк)
  const v = g.createRadialGradient(S / 2, S / 2, S * 0.3, S / 2, S / 2, S / 2);
  v.addColorStop(0, "rgba(0,0,0,0)");
  v.addColorStop(0.75, "rgba(0,0,0,0.25)");
  v.addColorStop(1, "rgba(0,0,0,0.85)");
  g.fillStyle = v;
  g.fillRect(0, 0, S, S);

  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  lensCache.set(key, t);
  return t;
}

let brushed: THREE.CanvasTexture | null = null;

/** Шлифованная сталь: вертикальные риски для карты шероховатости. */
export function brushedTexture(): THREE.CanvasTexture {
  if (brushed) return brushed;
  const W = 512;
  const H = 64;
  const c = document.createElement("canvas");
  c.width = W;
  c.height = H;
  const g = c.getContext("2d")!;
  g.fillStyle = "rgb(110,110,110)";
  g.fillRect(0, 0, W, H);
  for (let i = 0; i < 1400; i++) {
    const v = 70 + Math.random() * 90;
    g.fillStyle = `rgba(${v},${v},${v},0.35)`;
    g.fillRect(Math.random() * W, 0, Math.random() < 0.8 ? 1 : 2, H);
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  brushed = t;
  return t;
}

// ---------- наклейки ----------

type Draw = (g: CanvasRenderingContext2D, S: number) => void;

function starPath(g: CanvasRenderingContext2D, cx: number, cy: number, R: number, r: number) {
  g.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const rad = i % 2 === 0 ? R : r;
    g.lineTo(cx + Math.cos(a) * rad, cy + Math.sin(a) * rad);
  }
  g.closePath();
}

/** Вырубная наклейка: белая кайма, тонкий серый контур, затем рисунок. */
function dieCut(shape: (g: CanvasRenderingContext2D) => void, art: Draw): Draw {
  return (g, S) => {
    g.save();
    g.lineJoin = "round";
    shape(g);
    g.lineWidth = S * 0.1;
    g.strokeStyle = "rgba(120,124,140,0.55)";
    g.stroke();
    g.lineWidth = S * 0.085;
    g.strokeStyle = "#fbfbfd";
    g.stroke();
    g.fillStyle = "#fbfbfd";
    g.fill();
    g.clip();
    art(g, S);
    g.restore();
  };
}

const STICKERS: Record<string, Draw> = {
  star: dieCut(
    (g) => starPath(g, 128, 134, 100, 44),
    (g) => {
      starPath(g, 128, 134, 86, 38);
      const gr = g.createLinearGradient(40, 40, 220, 220);
      gr.addColorStop(0, "#c9cff0");
      gr.addColorStop(1, "#7d86b8");
      g.fillStyle = gr;
      g.fill();
      g.lineWidth = 5;
      g.strokeStyle = "#4b527c";
      g.stroke();
    },
  ),
  goldStar: dieCut(
    (g) => starPath(g, 128, 134, 100, 44),
    (g) => {
      starPath(g, 128, 134, 84, 37);
      const gr = g.createLinearGradient(40, 40, 220, 220);
      gr.addColorStop(0, "#fff1b0");
      gr.addColorStop(0.5, "#e7b93c");
      gr.addColorStop(1, "#b07a12");
      g.fillStyle = gr;
      g.fill();
    },
  ),
  checker: dieCut(
    (g) => {
      g.beginPath();
      g.roundRect(22, 22, 212, 212, 10);
    },
    (g) => {
      const n = 6;
      const s = 192 / n;
      for (let y = 0; y < n; y++)
        for (let x = 0; x < n; x++) {
          g.fillStyle = (x + y) % 2 ? "#f4f4f4" : "#141414";
          g.fillRect(32 + x * s, 32 + y * s, s, s);
        }
    },
  ),
  pixel: dieCut(
    (g) => {
      g.beginPath();
      g.arc(128, 128, 112, 0, Math.PI * 2);
    },
    (g) => {
      g.beginPath();
      g.arc(128, 128, 98, 0, Math.PI * 2);
      g.fillStyle = "#2f6fd6";
      g.fill();
      // пиксельная сетка и пиксельное лицо
      const px = 16;
      for (let y = 32; y < 224; y += px)
        for (let x = 32; x < 224; x += px) {
          g.fillStyle = (x + y) % 32 ? "rgba(255,255,255,0.08)" : "rgba(0,0,0,0.06)";
          g.fillRect(x, y, px - 1, px - 1);
        }
      const on = [
        [5, 4], [9, 4], [5, 5], [9, 5],
        [3, 8], [11, 8], [4, 9], [10, 9], [5, 10], [6, 10], [7, 10], [8, 10], [9, 10],
      ];
      g.fillStyle = "#eaf2ff";
      for (const [x, y] of on) g.fillRect(16 + x! * px, 16 + y! * px, px - 1, px - 1);
    },
  ),
  bear: dieCut(
    (g) => {
      g.beginPath();
      g.arc(72, 70, 40, 0, Math.PI * 2);
      g.moveTo(224, 70);
      g.arc(184, 70, 40, 0, Math.PI * 2);
      g.moveTo(222, 140);
      g.ellipse(128, 140, 94, 84, 0, 0, Math.PI * 2);
    },
    (g) => {
      g.fillStyle = "#ffffff";
      g.fillRect(0, 0, 256, 256);
      g.fillStyle = "#f2c9d2";
      for (const x of [72, 184]) {
        g.beginPath();
        g.arc(x, 72, 18, 0, Math.PI * 2);
        g.fill();
      }
      g.fillStyle = "#2b2b33";
      for (const x of [98, 158]) {
        g.beginPath();
        g.arc(x, 134, 9, 0, Math.PI * 2);
        g.fill();
      }
      g.beginPath();
      g.ellipse(128, 160, 12, 8, 0, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = "rgba(240,130,150,0.55)";
      for (const x of [78, 178]) {
        g.beginPath();
        g.ellipse(x, 166, 16, 10, 0, 0, Math.PI * 2);
        g.fill();
      }
      g.lineWidth = 4;
      g.strokeStyle = "rgba(90,90,110,0.5)";
      g.beginPath();
      g.ellipse(128, 140, 92, 82, 0, 0, Math.PI * 2);
      g.stroke();
    },
  ),
  rainbow: dieCut(
    (g) => {
      g.beginPath();
      g.arc(128, 170, 112, Math.PI, 0);
      g.lineTo(240, 200);
      g.arc(200, 200, 40, 0, Math.PI);
      g.lineTo(56, 200);
      g.arc(56, 200, 40, 0, Math.PI);
      g.closePath();
    },
    (g) => {
      RAINBOW.forEach((col, i) => {
        g.beginPath();
        g.arc(128, 172, 98 - i * 11, Math.PI, 0);
        g.lineWidth = 11;
        g.strokeStyle = col;
        g.stroke();
      });
      g.fillStyle = "#ffffff";
      for (const [x, y, r] of [[54, 196, 30], [80, 206, 24], [202, 196, 30], [176, 206, 24]] as const) {
        g.beginPath();
        g.arc(x, y, r, 0, Math.PI * 2);
        g.fill();
      }
    },
  ),
};

export type StickerKind = keyof typeof STICKERS;
const stickerCache = new Map<string, THREE.CanvasTexture>();

export function stickerTexture(kind: StickerKind): THREE.CanvasTexture {
  const hit = stickerCache.get(kind);
  if (hit) return hit;
  const S = 256;
  const c = document.createElement("canvas");
  c.width = c.height = S;
  STICKERS[kind]!(c.getContext("2d")!, S);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  stickerCache.set(kind, t);
  return t;
}
