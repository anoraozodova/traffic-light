"use client";
import { RoundedBox } from "@react-three/drei";
import { useRef, type ReactNode } from "react";
import * as THREE from "three";
import type { ServiceId } from "@status-light/shared";
import type { LampAnim, LampVisual } from "./anim";
import { Lamp, HOUSING } from "./Lamp";
import { NeonTube } from "./NeonTube";
import { Clamp, Pole, POLE_R } from "./Pole";
import { Clover } from "./symbols/Clover";
import { Heart } from "./symbols/Heart";
import { Rainbow } from "./symbols/Rainbow";
import { Smile } from "./symbols/Smile";
import { rainbowTexture } from "./textures";

/** Расположение: шахматный порядок — справа, слева, справа, слева. */
export const LAYOUT: Record<ServiceId, { x: number; y: number; side: 1 | -1 }> = {
  api: { x: 1.15, y: 2.3, side: 1 },
  db: { x: -1.15, y: 0.55, side: -1 },
  queue: { x: 1.15, y: -0.5, side: 1 },
  cache: { x: -1.15, y: -2.15, side: -1 },
};

const LENS: Record<ServiceId, { color: string; matte?: boolean }> = {
  api: { color: "#ff2a3d" },
  db: { color: "#ffb21a" },
  queue: { color: "#2a9a52", matte: true },
  cache: { color: "#ffffff" },
};

const SYMBOL: Record<ServiceId, (a: React.MutableRefObject<LampAnim>) => ReactNode> = {
  api: (a) => <Heart anim={a} />,
  db: (a) => <Smile anim={a} />,
  queue: (a) => <Clover anim={a} />,
  cache: (a) => <Rainbow anim={a} />,
};

export interface TrafficLightProps {
  visuals: Record<ServiceId, LampVisual>;
  jolts: Record<ServiceId, number>;
  selected: ServiceId | null;
  reducedMotion: boolean;
  cards?: Partial<Record<ServiceId, ReactNode>>;
  onHover?: (id: ServiceId | null) => void;
  onSelect?: (id: ServiceId) => void;
}

/** Маленький оранжевый указатель-стрелка (часть «железа» светофора). */
function ArrowSign() {
  const anim = useRef<LampAnim>({ intensity: 1, progress: 1, flash: 0 });
  return (
    <group position={[-0.82, 1.82, 0.36]} rotation-y={0.2}>
      <RoundedBox args={[0.62, 0.62, 0.3]} radius={0.06} smoothness={3} castShadow>
        <meshStandardMaterial color="#e0640a" metalness={0.3} roughness={0.45} />
      </RoundedBox>
      <mesh position-z={0.151}>
        <planeGeometry args={[0.5, 0.5]} />
        <meshStandardMaterial color="#ff8a1f" emissive="#ff7a10" emissiveIntensity={0.9} />
      </mesh>
      <group position-z={0.17}>
        <NeonTube points={[[-0.15, 0], [0, 0], [0.14, 0]]} radius={0.022} color="#fff0d0" anim={anim} glow={1.6} />
        <NeonTube points={[[0.03, 0.12], [0.1, 0.05], [0.16, 0], [0.1, -0.05], [0.03, -0.12]]} radius={0.022} color="#fff0d0" anim={anim} glow={1.6} />
      </group>
    </group>
  );
}

export function TrafficLight(p: TrafficLightProps) {
  const rainbow = rainbowTexture();
  return (
    <group>
      <Pole />
      <ArrowSign />
      {(Object.keys(LAYOUT) as ServiceId[]).map((id) => {
        const l = LAYOUT[id];
        const reach = Math.abs(l.x) - HOUSING.w / 2 - POLE_R + 0.5;
        return (
          <group key={id}>
            <Clamp y={l.y + 0.5} side={l.side} reach={reach} />
            <Clamp y={l.y - 0.5} side={l.side} reach={reach} />
            <Lamp
              id={id}
              position={[l.x, l.y, 0.42]}
              rotationY={-l.side * 0.26}
              lensColor={LENS[id].color}
              lensMap={id === "cache" ? (rainbow as THREE.Texture) : undefined}
              matte={LENS[id].matte}
              visual={p.visuals[id]}
              jolt={p.jolts[id]}
              selected={p.selected === id}
              reducedMotion={p.reducedMotion}
              card={p.cards?.[id]}
              onHover={p.onHover}
              onSelect={p.onSelect}
              symbol={SYMBOL[id]}
            />
          </group>
        );
      })}
    </group>
  );
}
