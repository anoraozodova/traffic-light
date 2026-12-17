"use client";
import { useFrame } from "@react-three/fiber";
import { useMemo, useRef, type MutableRefObject } from "react";
import * as THREE from "three";
import type { LampAnim } from "./anim";

interface Props {
  points: [number, number][];
  closed?: boolean;
  radius?: number;
  color: string;
  anim: MutableRefObject<LampAnim>;
  z?: number;
  /** Сколько ярче «горящая» трубка (значения > 1 подхватывает Bloom). */
  glow?: number;
}

const OFF = new THREE.Color("#3a3d46");

/** Неоновая трубка по кривой: TubeGeometry + неосвещаемый материал без tone mapping. */
export function NeonTube({ points, closed = false, radius = 0.028, color, anim, z = 0, glow = 5 }: Props) {
  const geometry = useMemo(() => {
    const curve = new THREE.CatmullRomCurve3(
      points.map(([x, y]) => new THREE.Vector3(x, y, z)),
      closed,
      "centripetal",
    );
    return new THREE.TubeGeometry(curve, Math.max(24, points.length * 3), radius, 10, closed);
  }, [points, closed, radius, z]);

  const base = useMemo(() => new THREE.Color(color), [color]);
  const mat = useRef<THREE.MeshBasicMaterial>(null);

  useFrame(() => {
    const a = anim.current;
    const m = mat.current;
    if (!m) return;
    const k = Math.min(1, a.intensity);
    // Погасшая трубка — тусклое стекло; горящая — яркий цвет > 1.
    m.color.copy(OFF).lerp(base, Math.min(1, k * 1.5)).multiplyScalar(0.35 + k * glow + a.flash * 4);
    const count = geometry.index?.count ?? 0;
    const drawn = a.progress >= 1 ? count : Math.floor((count * a.progress) / 3) * 3;
    geometry.setDrawRange(0, drawn);
  });

  return (
    <mesh geometry={geometry}>
      <meshBasicMaterial ref={mat} toneMapped={false} />
    </mesh>
  );
}
