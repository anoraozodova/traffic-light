"use client";
import { Environment, Lightformer } from "@react-three/drei";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Bloom, EffectComposer, ToneMapping, Vignette } from "@react-three/postprocessing";
import { ToneMappingMode } from "postprocessing";
import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { damp } from "./anim";
import { backgroundTexture } from "./textures";
import { TrafficLight, type TrafficLightProps } from "./TrafficLight";

export interface SceneProps extends TrafficLightProps {
  /** Режим «Под капотом»: камера отъезжает, светофор смещается влево. */
  hood: boolean;
  mobile: boolean;
}

const FOV = 34;
/** Сколько сцены должно помещаться в кадр (ед.). */
const FIT = { w: 6.0, h: 9.8 };
/** На телефоне сверху шапка, снизу панель — светофору остаётся середина экрана. */
const FIT_MOBILE = { w: 5.4, h: 12.2 };

function CameraRig({ hood, reducedMotion, mobile }: { hood: boolean; reducedMotion: boolean; mobile: boolean }) {
  const { camera, size, pointer } = useThree();
  const shift = useRef(0);
  const dist = useRef(0);
  const look = useRef({ x: 0, y: 0 });
  const target = new THREE.Vector3();

  useFrame((state, dt) => {
    dt = Math.min(dt, 0.1);
    const aspect = size.width / size.height;
    const tan = Math.tan(THREE.MathUtils.degToRad(FOV / 2));
    const usableAspect = hood && !mobile ? aspect * 0.55 : aspect;
    const fit = mobile ? FIT_MOBILE : FIT;
    const zoomOut = hood && !mobile ? 1.22 : 1;
    const targetDist = Math.max(fit.h / 2 / tan, fit.w / 2 / (tan * usableAspect)) * zoomOut;
    dist.current = dist.current ? damp(dist.current, targetDist, 0.35, dt) : targetDist;
    const d = dist.current;
    const halfW = d * tan * aspect;

    // В «Под капотом» светофор уезжает в левую часть кадра.
    shift.current = damp(shift.current, hood && !mobile ? halfW * 0.47 : 0, 0.35, dt);

    const t = state.clock.elapsedTime;
    const parallax = !mobile && !reducedMotion;
    look.current.x = damp(look.current.x, parallax ? pointer.x : 0, 0.4, dt);
    look.current.y = damp(look.current.y, parallax ? pointer.y : 0, 0.4, dt);
    const yaw = THREE.MathUtils.degToRad(6) * look.current.x + (reducedMotion ? 0 : Math.sin(t * 0.21) * 0.03);
    const pitch = THREE.MathUtils.degToRad(6) * look.current.y + (reducedMotion ? 0 : Math.sin(t * 0.17) * 0.015);

    // Центр чуть ниже светофора: он поднимается над нижней панелью хаоса.
    target.set(shift.current, mobile ? -0.45 : -0.75, 0);
    camera.position.set(
      target.x + Math.sin(yaw) * d,
      target.y + Math.sin(pitch) * d,
      Math.cos(yaw) * Math.cos(pitch) * d,
    );
    camera.lookAt(target);
  });
  return null;
}

function Background() {
  const { scene } = useThree();
  useEffect(() => {
    scene.background = backgroundTexture();
  }, [scene]);
  return null;
}

export default function Scene(props: SceneProps) {
  const [hidden, setHidden] = useState(false);
  useEffect(() => {
    const on = () => setHidden(document.hidden);
    document.addEventListener("visibilitychange", on);
    return () => document.removeEventListener("visibilitychange", on);
  }, []);

  return (
    <Canvas
      shadows
      dpr={props.mobile ? [1, 1.5] : [1, 2]}
      frameloop={hidden ? "never" : "always"}
      camera={{ fov: FOV, position: [0, 0, 14], near: 0.1, far: 100 }}
      gl={{ antialias: true, powerPreference: "high-performance" }}
      aria-hidden
    >
      <Background />
      <CameraRig hood={props.hood} reducedMotion={props.reducedMotion} mobile={props.mobile} />
      <ambientLight intensity={0.35} />
      <directionalLight
        position={[-5, 7, 9]}
        intensity={1.4}
        castShadow
        shadow-mapSize={[1024, 1024]}
        shadow-bias={-0.0004}
        shadow-camera-left={-5}
        shadow-camera-right={5}
        shadow-camera-top={6}
        shadow-camera-bottom={-6}
      />
      <directionalLight position={[6, 2, 4]} intensity={0.5} color="#dfe3ff" />

      {/* Своя студийная сцена для отражений — без загрузки HDR из сети */}
      <Environment resolution={256} frames={1}>
        <Lightformer form="rect" intensity={2.2} position={[0, 6, 2]} rotation-x={Math.PI / 2} scale={[12, 4, 1]} />
        <Lightformer form="rect" intensity={1.4} position={[-6, 1, 3]} rotation-y={Math.PI / 2} scale={[3, 10, 1]} />
        <Lightformer form="rect" intensity={1.1} position={[6, 0, 3]} rotation-y={-Math.PI / 2} scale={[3, 10, 1]} />
        <Lightformer form="rect" intensity={0.8} position={[0, 0, 8]} scale={[10, 6, 1]} color="#eceefe" />
        <Lightformer form="ring" intensity={1.5} position={[3, 3, 6]} scale={1.5} />
      </Environment>

      <TrafficLight {...props} />

      <EffectComposer multisampling={props.mobile ? 0 : 4}>
        <Bloom mipmapBlur luminanceThreshold={0.9} intensity={1.2} resolutionScale={props.mobile ? 0.5 : 1} />
        <Vignette offset={0.35} darkness={0.28} />
        <ToneMapping mode={ToneMappingMode.NEUTRAL} />
      </EffectComposer>
    </Canvas>
  );
}
