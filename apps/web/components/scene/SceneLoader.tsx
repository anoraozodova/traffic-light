"use client";
import dynamic from "next/dynamic";

/** Three.js-сцена грузится без SSR: интерфейс и текст видны сразу. */
export const SceneLoader = dynamic(() => import("./Scene"), { ssr: false, loading: () => null });
