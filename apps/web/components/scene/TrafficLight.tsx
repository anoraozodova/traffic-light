"use client";
import { RoundedBox } from "@react-three/drei";
import { useRef, type ReactNode } from "react";
import type { ServiceId } from "@status-light/shared";
import type { LampAnim, LampVisual } from "./anim";
import { Lamp, HOUSING } from "./Lamp";
import { NeonTube } from "./NeonTube";
import { Clamp, Pole, POLE_R } from "./Pole";
import { Clover } from "./symbols/Clover";
import { Heart } from "./symbols/Heart";
import { Rainbow } from "./symbols/Rainbow";
import { Smile } from "./symbols/Smile";
import { Stickers } from "./Stickers";

/** Расположение: шахматный порядок — справа, слева, справа, слева. */
export const LAYOUT: Record<ServiceId, { x: number; y: number; side: 1 | -1 }> = {
  api: { x: 1.15, y: 1.9, side: 1 },
  db: { x: -1.15, y: 0.34, side: -1 },
  queue: { x: 1.15, y: -0.38, side: 1 },
  cache: { x: -1.15, y: -1.94, side: -1 },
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
    <group position={[-0.8, 1.56, 0.34]} rotation-y={-0.25}>
      <RoundedBox args={[0.62, 0.62, 0.3]} radius={0.06} smoothness={3} castShadow>
        <meshPhysicalMaterial color="#d85a08" metalness={0.2} roughness={0.4} clearcoat={0.8} clearcoatRoughness={0.2} />
      </RoundedBox>
      <mesh position-z={0.151}>
        <planeGeometry args={[0.5, 0.5]} />
        <meshStandardMaterial color="#ff8a1f" emissive="#ff7a10" emissiveIntensity={0.9} />
      </mesh>
      <group position-z={0.17}>
        <NeonTube points={[[-0.15, 0], [0, 0], [0.14, 0]]} radius={0.022} color="#fff0d0" anim={anim} glow={1.6} backing={false} />
        <NeonTube points={[[0.03, 0.12], [0.1, 0.05], [0.16, 0], [0.1, -0.05], [0.03, -0.12]]} radius={0.022} color="#fff0d0" anim={anim} glow={1.6} backing={false} />
      </group>
    </group>
  );
}

export function TrafficLight(p: TrafficLightProps) {
  return (
    <group>
      <Pole />
      <ArrowSign />
      <Stickers />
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
              rotationY={l.side * 0.34}
              lensColor={LENS[id].color}
              rainbow={id === "cache"}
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
