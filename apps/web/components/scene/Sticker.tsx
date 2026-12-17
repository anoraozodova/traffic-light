"use client";
import { useMemo } from "react";
import * as THREE from "three";
import { stickerTexture, type StickerKind } from "./textures";

interface Props {
  kind: StickerKind;
  /** Высота на столбе. */
  y: number;
  /** Угол вокруг столба, градусы (0 — к камере, + — вправо). */
  angle: number;
  /** Размер наклейки. */
  size: number;
  radius: number;
}

/** Виниловая наклейка, обёрнутая по цилиндру столба. */
export function Sticker({ kind, y, angle, size, radius }: Props) {
  const geometry = useMemo(() => {
    const len = size / radius;
    return new THREE.CylinderGeometry(radius, radius, size, 24, 1, true, -len / 2, len);
  }, [size, radius]);
  const material = useMemo(
    () =>
      new THREE.MeshPhysicalMaterial({
        map: stickerTexture(kind),
        transparent: true,
        alphaTest: 0.4,
        roughness: 0.42,
        clearcoat: 0.7,
        clearcoatRoughness: 0.25,
        polygonOffset: true,
        polygonOffsetFactor: -2,
      }),
    [kind],
  );
  return (
    <group position-y={y} rotation-y={(angle * Math.PI) / 180}>
      <mesh geometry={geometry} material={material} receiveShadow />
    </group>
  );
}
