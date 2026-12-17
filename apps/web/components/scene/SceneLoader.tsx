"use client";
import dynamic from "next/dynamic";
import { Component, type ReactNode } from "react";
import { useWebGL } from "@/lib/hooks";
import { Fallback2D } from "./Fallback2D";
import type { SceneProps } from "./Scene";

/** Three.js-сцена грузится без SSR: интерфейс и текст видны сразу. */
const Scene = dynamic(() => import("./Scene"), { ssr: false, loading: () => null });

class SceneBoundary extends Component<{ fallback: ReactNode; children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}

export function SceneLoader(props: SceneProps) {
  const webgl = useWebGL();
  const fallback = <Fallback2D visuals={props.visuals} />;
  if (webgl === null) return null;
  if (!webgl) return fallback;
  return (
    <SceneBoundary fallback={fallback}>
      <Scene {...props} />
    </SceneBoundary>
  );
}
