"use client";
import { useEffect, useRef } from "react";
import { prefersReducedMotion } from "@/lib/gsap";
import { createHeroScene, type HeroSceneHandle } from "./hero-scene/createHeroScene";

declare global {
  interface Window {
    /** Dev/perf hook: frames rendered by the hero scene (loop must stop when offscreen). */
    __deebHeroScene?: { readonly frames: number };
  }
}

/**
 * Client-only Three.js hero (loaded via next/dynamic, ssr:false).
 * Calls `onReady` after the first frame and `onFallback` when WebGL is unavailable or lost.
 */
export default function HeroScene({ onReady, onFallback }: { onReady: () => void; onFallback: () => void }) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const probe = document.createElement("canvas");
    const gl = probe.getContext("webgl2") ?? probe.getContext("webgl");
    if (!gl) {
      onFallback();
      return;
    }
    let handle: HeroSceneHandle | null = null;
    try {
      handle = createHeroScene(canvas, { reducedMotion: prefersReducedMotion(), onContextLost: onFallback });
    } catch {
      handle = null;
    }
    if (!handle) {
      onFallback();
      return;
    }
    window.__deebHeroScene = handle;
    onReady();
    return () => {
      handle?.dispose();
      if (window.__deebHeroScene === handle) delete window.__deebHeroScene;
    };
  }, [onReady, onFallback]);

  return <canvas ref={ref} aria-hidden="true" className="block h-full w-full" />;
}
