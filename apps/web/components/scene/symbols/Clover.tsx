"use client";
import { useFrame } from "@react-three/fiber";
import { useMemo, type MutableRefObject } from "react";
import * as THREE from "three";
import type { LampAnim } from "../anim";
import { NeonTube } from "../NeonTube";
import { heartPoints } from "./Heart";

/** Лист-сердечко с кончиком в центре, повёрнутый на угол. */
function leaf(angleDeg: number): [number, number][] {
  const s = 0.0122;
  const rot = ((angleDeg - 90) * Math.PI) / 180;
  const c = Math.cos(rot);
  const sn = Math.sin(rot);
  return heartPoints(1, 48).map(([x, y]) => {
    const lx = x * s;
    const ly = (y - 2.5 + 17) * s; // кончик сердца в (0,0)
    return [lx * c - ly * sn, lx * sn + ly * c + 0.06];
  });
}

const LEAVES = [90, 210, 330].map(leaf);
const STEM: [number, number][] = [
  [0, 0.04],
  [0.03, -0.12],
  [0.09, -0.28],
  [0.2, -0.5],
];

export function Clover({ anim }: { anim: MutableRefObject<LampAnim> }) {
  const neon = "#7dffa8";
  const shapes = useMemo(
    () => LEAVES.map((pts) => new THREE.ShapeGeometry(new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y))), 24)),
    [],
  );
  // Неосвещаемый материал: свет самой лампы не должен «засвечивать» тёмный клевер.
  const fillMat = useMemo(() => new THREE.MeshBasicMaterial({ color: "#0d5a2a", side: THREE.DoubleSide }), []);
  const dark = useMemo(() => new THREE.Color("#0a2213"), []);
  const lit = useMemo(() => new THREE.Color("#11602f"), []);
  useFrame(() => {
    fillMat.color.copy(dark).lerp(lit, Math.min(1, anim.current.intensity + anim.current.flash));
  });
  return (
    <group>
      {/* Заливка листьев — как объёмный клевер на матовом стекле */}
      {shapes.map((g, i) => (
        <mesh key={i} geometry={g} position-z={-0.01} material={fillMat} />
      ))}
      {LEAVES.map((pts, i) => (
        <NeonTube key={i} points={pts} closed radius={0.03} color={neon} anim={anim} glow={1.8} />
      ))}
      <NeonTube points={STEM} radius={0.036} color={neon} anim={anim} glow={1.8} />
    </group>
  );
}
