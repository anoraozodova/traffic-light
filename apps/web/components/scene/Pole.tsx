"use client";
import { useMemo } from "react";
import * as THREE from "three";
import { stripeTexture } from "./textures";

export const POLE_R = 0.45;
const steel = new THREE.MeshStandardMaterial({ color: "#4b5566", metalness: 0.8, roughness: 0.35 });
const collar = new THREE.MeshStandardMaterial({ color: "#a3abb8", metalness: 0.9, roughness: 0.25 });

/** Полоса жёлто-чёрной «зебры» на столбе. */
function Stripes({ from, to }: { from: number; to: number }) {
  const h = to - from;
  const mat = useMemo(() => {
    const t = stripeTexture().clone();
    t.needsUpdate = true;
    const circumference = 2 * Math.PI * POLE_R;
    t.repeat.set(3, h / (circumference / 3));
    return new THREE.MeshStandardMaterial({ map: t, metalness: 0.25, roughness: 0.45 });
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
      <mesh material={steel} receiveShadow castShadow>
        <cylinderGeometry args={[POLE_R, POLE_R, 24, 64]} />
      </mesh>
      <Stripes from={3.45} to={12} />
      <Collar y={3.45} />
      <Collar y={4.6} />
      <Stripes from={-12} to={-3.35} />
      <Collar y={-3.35} />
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
