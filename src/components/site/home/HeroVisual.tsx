"use client";
import Image from "next/image";
import dynamic from "next/dynamic";
import { useCallback, useState } from "react";
import { cn } from "@/lib/utils";

const HeroScene = dynamic(() => import("./HeroScene"), { ssr: false });

/**
 * Hero right side: a glass frame holding the Three.js "BIM tower" scene.
 * SSR renders the same aspect box with the blurred cover image (no CLS); the scene fades in
 * after its first frame. Without WebGL, under context loss or on error the image stays.
 */
export function HeroVisual({ alt }: { alt: string }) {
  const [state, setState] = useState<"loading" | "ready" | "fallback">("loading");
  const onReady = useCallback(() => setState((s) => (s === "fallback" ? s : "ready")), []);
  const onFallback = useCallback(() => setState("fallback"), []);
  const showScene = state !== "fallback";

  return (
    <div className="relative w-full">
      {/* iso grid backdrop */}
      <div aria-hidden="true" className="iso-grid pointer-events-none absolute -inset-x-16 -inset-y-20 -z-10" />
      {/* ambient vignette behind the frame */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -inset-x-12 -inset-y-10 -z-[5] bg-[radial-gradient(55%_60%_at_50%_55%,rgba(255,90,42,0.16),transparent_70%)]"
      />

      {/* glass frame */}
      <div className="card relative overflow-hidden rounded-[var(--radius-xl)] p-2 shadow-[var(--shadow-pop)]">
        <div className="relative aspect-[4/3] min-h-[260px] w-full overflow-hidden rounded-[calc(var(--radius-xl)-8px)] bg-[#0a0b10] lg:aspect-[5/4]">
          <span className="sr-only">{alt}</span>

          {/* static placeholder / fallback */}
          <Image
            src="/brand/hero-cover-sm.webp"
            alt=""
            aria-hidden="true"
            fill
            priority
            sizes="(max-width: 1024px) 100vw, 640px"
            className={cn(
              "object-cover transition-opacity duration-700 ease-out",
              state === "fallback" ? "opacity-100 blur-0" : "blur-[6px]",
              state === "ready" ? "opacity-0" : "opacity-70",
            )}
          />

          {/* three.js scene */}
          {showScene ? (
            <div className={cn("absolute inset-0 transition-opacity duration-1000 ease-out", state === "ready" ? "opacity-100" : "opacity-0")}>
              <HeroScene onReady={onReady} onFallback={onFallback} />
            </div>
          ) : null}

          {/* depth vignette on top so edges melt into the frame */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-[radial-gradient(85%_85%_at_50%_45%,transparent_55%,rgba(10,11,16,0.9)_100%)]"
          />
        </div>

        {/* frame chrome */}
        <div aria-hidden="true" className="pointer-events-none absolute inset-x-6 top-0 h-px bg-gradient-to-r from-transparent via-brand-300/60 to-transparent" />
        <div aria-hidden="true" className="absolute start-5 top-5 flex gap-1.5">
          <span className="h-1.5 w-1.5 rounded-full bg-brand-400/70" />
          <span className="h-1.5 w-1.5 rounded-full bg-cyan-400/60" />
          <span className="h-1.5 w-1.5 rounded-full bg-fg-4/60" />
        </div>
      </div>

      {/* soft glow underneath */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-x-10 -bottom-8 -z-[1] h-24 rounded-full bg-brand-500/25 blur-3xl" />
    </div>
  );
}
