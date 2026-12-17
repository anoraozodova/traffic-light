"use client";
import { Html, RoundedBox } from "@react-three/drei";
import { useFrame, type ThreeEvent } from "@react-three/fiber";
import { useEffect, useMemo, useRef, useState, type MutableRefObject, type ReactNode } from "react";
import * as THREE from "three";
import type { ServiceId } from "@status-light/shared";
import { damp, makeNoise, type LampAnim, type LampVisual } from "./anim";
import { lensTexture } from "./textures";

export const HOUSING = { w: 1.8, h: 1.8, d: 1.0, r: 0.24 };
const FRONT = HOUSING.d / 2;
const LENS_R = 0.7;
const BOOT_S = 3;

/** Козырёк: полый цилиндр, срезанный наискосок (сверху длиннее). Внутренняя сторона темнее. */
function makeHood(r: number, R: number, depthTop: number, depthBottom: number, seg = 64): THREE.BufferGeometry {
  const pos: number[] = [];
  const col: number[] = [];
  const outer = [1, 1, 1];
  const inner = [0.22, 0.23, 0.26];
  const depth = (a: number) => depthBottom + ((depthTop - depthBottom) * (1 + Math.sin(a))) / 2;
  const quad = (a: number[], b: number[], c: number[], d: number[], shade: number[]) => {
    pos.push(...a, ...b, ...c, ...a, ...c, ...d);
    for (let i = 0; i < 6; i++) col.push(...shade);
  };
  for (let i = 0; i < seg; i++) {
    const a0 = (i / seg) * Math.PI * 2;
    const a1 = ((i + 1) / seg) * Math.PI * 2;
    const p = (rad: number, a: number, z: number) => [Math.cos(a) * rad, Math.sin(a) * rad, z];
    const d0 = depth(a0);
    const d1 = depth(a1);
    quad(p(R, a0, 0), p(R, a1, 0), p(R, a1, d1), p(R, a0, d0), outer); // снаружи
    quad(p(r, a1, 0), p(r, a0, 0), p(r, a0, d0), p(r, a1, d1), inner); // внутри
    quad(p(R, a0, d0), p(R, a1, d1), p(r, a1, d1), p(r, a0, d0), outer); // торец
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
  g.computeVertexNormals();
  return g;
}

/** Выпуклое стекло линзы — сферический сегмент. */
function makeDome(radius: number, height: number) {
  const R = (radius * radius + height * height) / (2 * height);
  const theta = Math.asin(radius / R);
  const g = new THREE.SphereGeometry(R, 64, 16, 0, Math.PI * 2, 0, theta);
  g.rotateX(Math.PI / 2);
  g.translate(0, 0, -(R - height));
  return g;
}

export interface LampProps {
  id: ServiceId;
  position: [number, number, number];
  rotationY: number;
  lensColor: string;
  /** Радужная линза (кэш). */
  rainbow?: boolean;
  /** Матовое стекло (клевер). */
  matte?: boolean;
  visual: LampVisual;
  reducedMotion: boolean;
  /** Меняется при событии chaos — корпус коротко дёргается. */
  jolt: number;
  selected: boolean;
  card?: ReactNode;
  onHover?: (id: ServiceId | null) => void;
  onSelect?: (id: ServiceId) => void;
  symbol: (anim: MutableRefObject<LampAnim>) => ReactNode;
}

// Корпус: тёмная порошковая краска с лёгким лаком — сатиновый блеск, как у настоящего светофора.
const housingMat = new THREE.MeshPhysicalMaterial({
  color: "#262a32",
  metalness: 0.35,
  roughness: 0.48,
  clearcoat: 0.55,
  clearcoatRoughness: 0.28,
});
const hoodMat = new THREE.MeshPhysicalMaterial({
  color: "#272b33",
  vertexColors: true,
  metalness: 0.4,
  roughness: 0.32,
  clearcoat: 0.8,
  clearcoatRoughness: 0.18,
  side: THREE.DoubleSide,
});
const boltMat = new THREE.MeshStandardMaterial({ color: "#9aa2ae", metalness: 0.95, roughness: 0.22 });

export function Lamp(props: LampProps) {
  const { position, rotationY, lensColor, rainbow, matte, visual, reducedMotion, jolt, selected } = props;
  const group = useRef<THREE.Group>(null);
  const glowMat = useRef<THREE.MeshStandardMaterial>(null);
  const light = useRef<THREE.PointLight>(null);
  const innerLight = useRef<THREE.PointLight>(null);
  const outlineMat = useRef<THREE.MeshBasicMaterial>(null);
  const anim = useRef<LampAnim>({ intensity: visual.status === "UP" ? 1 : 0, progress: 1, flash: 0 });
  const [hovered, setHovered] = useState(false);

  const hood = useMemo(() => makeHood(LENS_R, LENS_R + 0.12, 1.0, 0.34), []);
  const dome = useMemo(() => makeDome(LENS_R, 0.13), []);
  const noise = useMemo(() => makeNoise(Math.random() * 100), []);
  const lens = useMemo(() => new THREE.Color(lensColor), [lensColor]);
  const lensMap = useMemo(() => lensTexture(lensColor, rainbow), [lensColor, rainbow]);

  // Таймеры анимации (без ререндеров)
  const s = useRef({ bootStart: -1, bootEnd: -1, dropUntil: 0, joltStart: -10, hoverZ: 0, outline: 0 });
  const clockRef = useRef(0);

  useEffect(() => {
    if (visual.booting) {
      s.current.bootStart = clockRef.current;
      anim.current.progress = 0;
    }
  }, [visual.booting]);

  useEffect(() => {
    if (jolt > 0) s.current.joltStart = clockRef.current;
  }, [jolt]);

  useFrame((state, dt) => {
    const t = state.clock.elapsedTime;
    clockRef.current = t;
    const a = anim.current;
    const st = s.current;
    dt = Math.min(dt, 0.1);

    // --- яркость по статусу ---
    if (visual.booting) {
      // Перезапуск: трубка прорисовывается за 3 с, в конце вспышка.
      const p = Math.min(1, (t - st.bootStart) / BOOT_S);
      a.progress = p;
      a.intensity = damp(a.intensity, 0.85, 0.08, dt);
      if (p >= 1 && st.bootEnd < st.bootStart) {
        st.bootEnd = t;
        a.flash = 1;
      }
    } else {
      a.progress = 1;
      if (st.bootStart >= 0 && st.bootEnd < st.bootStart) {
        st.bootEnd = t;
        a.flash = 1;
      }
      const recentlyBooted = st.bootEnd > 0 && t - st.bootEnd < 10;
      let target = 0;
      let tau = 0.15;
      switch (visual.status) {
        case "UP":
          target = 1;
          break;
        case "DEGRADED":
          if (reducedMotion) {
            target = 0.35;
          } else {
            // «Плохой контакт»: шум + редкие провалы почти в ноль на 50–100 мс.
            if (t > st.dropUntil && Math.random() < dt * 1.6) st.dropUntil = t + 0.05 + Math.random() * 0.05;
            target = t < st.dropUntil ? 0.03 : 0.35 + 0.65 * noise(t * 9);
            tau = 0.02;
          }
          break;
        case "DOWN":
          // Сразу после перезапуска лампа горит, пока монитор не подтвердит UP.
          target = recentlyBooted ? 0.8 : 0;
          break;
        case "OFFLINE":
          target = 0.06;
          break;
      }
      a.intensity = damp(a.intensity, target, tau, dt);
    }
    a.flash = damp(a.flash, 0, 0.25, dt);

    const k = a.intensity + a.flash * 0.8;
    if (glowMat.current) glowMat.current.emissiveIntensity = 0.025 + k * (matte ? 1.05 : 1.3);
    if (light.current) light.current.intensity = k * 7;
    if (innerLight.current) innerLight.current.intensity = k * 2.2;

    // Красный контур корпуса в DOWN
    const outlineTarget = visual.status === "DOWN" && !visual.booting ? 1 : 0;
    st.outline = damp(st.outline, outlineTarget, 0.15, dt);
    if (outlineMat.current) outlineMat.current.opacity = st.outline * 0.9;

    // Наведение — корпус выдвигается вперёд; рывок при chaos
    st.hoverZ = damp(st.hoverZ, hovered || selected ? 0.18 : 0, 0.1, dt);
    const g = group.current;
    if (g) {
      const jt = t - st.joltStart;
      const j = !reducedMotion && jt < 0.5 ? (1 - jt / 0.5) * Math.sin(jt * 55) : 0;
      g.position.set(position[0] + j * 0.05, position[1], position[2] + st.hoverZ);
      g.rotation.set(0, rotationY, j * 0.05);
    }
  });

  const over = (e: ThreeEvent<PointerEvent>) => {
    e.stopPropagation();
    setHovered(true);
    props.onHover?.(props.id);
    document.body.style.cursor = "pointer";
  };
  const out = () => {
    setHovered(false);
    props.onHover?.(null);
    document.body.style.cursor = "";
  };

  return (
    <group ref={group} position={position} rotation-y={rotationY}>
      <group onPointerOver={over} onPointerOut={out} onClick={(e) => (e.stopPropagation(), props.onSelect?.(props.id))}>
        <RoundedBox args={[HOUSING.w, HOUSING.h, HOUSING.d]} radius={HOUSING.r} smoothness={4} material={housingMat} castShadow receiveShadow />
        {/* тонкий красный контур в DOWN */}
        <RoundedBox args={[HOUSING.w + 0.07, HOUSING.h + 0.07, HOUSING.d + 0.07]} radius={HOUSING.r + 0.03} smoothness={4}>
          <meshBasicMaterial ref={outlineMat} color="#ff2a3d" side={THREE.BackSide} transparent opacity={0} toneMapped={false} depthWrite={false} />
        </RoundedBox>
        {/* болты по углам */}
        {[
          [-1, -1],
          [1, -1],
          [-1, 1],
          [1, 1],
        ].map(([x, y], i) => (
          <mesh key={i} position={[x! * 0.74, y! * 0.74, FRONT + 0.008]} rotation-x={Math.PI / 2} material={boltMat}>
            <cylinderGeometry args={[0.04, 0.046, 0.04, 6]} />
          </mesh>
        ))}
        {/* козырёк */}
        <mesh geometry={hood} material={hoodMat} position-z={FRONT - 0.02} castShadow receiveShadow />
        {/* светящееся «дно» линзы */}
        <mesh position-z={FRONT + 0.01}>
          <circleGeometry args={[LENS_R, 64]} />
          <meshStandardMaterial
            ref={glowMat}
            color={rainbow ? "#2a2530" : lens.clone().multiplyScalar(0.14)}
            toneMapped={false}
            emissive="#ffffff"
            emissiveMap={lensMap}
            emissiveIntensity={1}
            roughness={0.55}
          />
        </mesh>
        {/* неоновый символ */}
        {/* на матовом стекле символ выпуклый — поверх линзы */}
        <group position-z={matte ? FRONT + 0.16 : FRONT + 0.05}>{props.symbol(anim)}</group>
        {/* стекло */}
        <mesh geometry={dome} position-z={FRONT + 0.012}>
          <meshPhysicalMaterial
            color={rainbow ? "#ffffff" : lensColor}
            roughness={matte ? 0.5 : 0.06}
            clearcoat={1}
            clearcoatRoughness={matte ? 0.4 : 0.03}
            ior={1.5}
            envMapIntensity={1.1}
            metalness={0}
            transparent
            opacity={matte ? 0.28 : 0.16}
            depthWrite={false}
          />
        </mesh>
        <pointLight ref={light} position={[0, 0, FRONT + 1.1]} color={rainbow ? "#ffd2f0" : lensColor} distance={4.5} decay={2} intensity={7} />
        {/* подсветка изнутри козырька — цветной отсвет на его стенках */}
        <pointLight ref={innerLight} position={[0, 0, FRONT + 0.25]} color={rainbow ? "#c9b6ff" : lensColor} distance={1.3} decay={2} intensity={2} />
      </group>
      {hovered && props.card && (
        <Html position={[0, HOUSING.h / 2 + 0.25, 0.6]} center zIndexRange={[20, 0]} style={{ pointerEvents: "none" }}>
          {props.card}
        </Html>
      )}
    </group>
  );
}
