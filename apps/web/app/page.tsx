"use client";
import { SceneLoader } from "@/components/scene/SceneLoader";

const UP = { status: "UP", booting: false } as const;

export default function Page() {
  return (
    <main style={{ position: "fixed", inset: 0 }}>
      <SceneLoader
        visuals={{ api: UP, db: UP, queue: UP, cache: UP }}
        jolts={{ api: 0, db: 0, queue: 0, cache: 0 }}
        selected={null}
        reducedMotion={false}
        hood={false}
        mobile={false}
      />
    </main>
  );
}
