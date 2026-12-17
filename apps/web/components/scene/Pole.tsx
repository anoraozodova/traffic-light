"use client";
import { useMemo } from "react";
import * as THREE from "three";
import { brushedTexture, stripeTexture } from "./textures";

export const POLE_R = 0.45;
export const STRIPES_TOP = 2.98;
export const STRIPES_BOTTOM = -2.92;
let steelMat: THREE.MeshStandardMaterial | null = null;
/** Шлифованная сталь с голубоватым отливом; риски — в карте шероховатости. */
function steel() {
  if (steelMat) return steelMat;
  const r = brushedTexture().clone();
  r.needsUpdate = true;
  r.repeat.set(3, 6);
  steelMat = new THREE.MeshStandardMaterial({ color: "#5d6778", metalness: 0.88, roughness: 0.42, roughnessMap: r, envMapIntensity: 1.2 });
  return steelMat;
}
const collar = new THREE.MeshStandardMaterial({ color: "#aab2be", metalness: 0.95, roughness: 0.2 });

/** Полоса жёлто-чёрной «зебры» на столбе. */
function Stripes({ from, to }: { from: number; to: number }) {
  const h = to - from;
  const mat = useMemo(() => {
    const t = stripeTexture().clone();
    t.needsUpdate = true;
    const circumference = 2 * Math.PI * POLE_R;
    t.repeat.set(3, h / (circumference / 3));
    // Глянцевая краска с лаком
    return new THREE.MeshPhysicalMaterial({ map: t, metalness: 0, roughness: 0.38, clearcoat: 1, clearcoatRoughness: 0.12 });
  }, [h]);
  return (
    <mesh position-y={from + h / 2} material={mat} receiveShadow>
      <cylinderGeometry args={[POLE_R + 0.006, POLE_R + 0.006, h, 64, 1, true]} />
    </mesh>
  );
}

function Collar({ y }: { y: number }) {
  return (
    <mesh position-y={y} material={collar} castShadow>
      <cylinderGeometry args={[POLE_R + 0.05, POLE_R + 0.05, 0.16, 48]} />
    </mesh>
  );
}

export function Pole() {
  return (
    <group>
      <mesh material={steel()} receiveShadow castShadow>
        <cylinderGeometry args={[POLE_R, POLE_R, 24, 64]} />
      </mesh>
      <Stripes from={STRIPES_TOP} to={12} />
      <Collar y={STRIPES_TOP} />
      <Collar y={STRIPES_TOP + 1.15} />
      <Stripes from={-12} to={STRIPES_BOTTOM} />
      <Collar y={STRIPES_BOTTOM} />
    </group>
  );
}

/** Металлический хомут вокруг столба с пластиной к корпусу. */
export function Clamp({ y, side, reach }: { y: number; side: 1 | -1; reach: number }) {
  return (
    <group position-y={y}>
      <mesh material={collar} castShadow>
        <cylinderGeometry args={[POLE_R + 0.035, POLE_R + 0.035, 0.12, 48]} />
      </mesh>
      <mesh material={collar} position={[side * (POLE_R + reach / 2), 0, 0.18]} castShadow>
        <boxGeometry args={[reach, 0.12, 0.22]} />
      </mesh>
      {/* болт хомута спереди */}
      <mesh material={collar} position={[0, 0, POLE_R + 0.05]} rotation-x={Math.PI / 2}>
        <cylinderGeometry args={[0.05, 0.05, 0.06, 12]} />
      </mesh>
    </group>
  );
}
