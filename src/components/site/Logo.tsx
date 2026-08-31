"use client";
import { useId } from "react";
import { cn } from "@/lib/utils";

/**
 * DEEB BIM mark — isometric wireframe tower on a circuit base.
 * "D" glows ember on the left face, "B" glows cyan on the right face.
 * All strokes carry data-attrs so GSAP can draw them (see Loader).
 * Gradient/filter ids are unique per instance (the mark is rendered several times per page).
 */
export function LogoMark({ className, size = 40, animated = false }: { className?: string; size?: number; animated?: boolean }) {
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const frameId = `dbm-frame-${uid}`;
  const emberId = `dbm-glow-ember-${uid}`;
  const cyanId = `dbm-glow-cyan-${uid}`;
  return (
    <svg
      viewBox="0 0 120 120"
      width={size}
      height={size}
      className={cn("shrink-0", className)}
      aria-hidden="true"
      data-logo={animated ? "animated" : undefined}
    >
      <defs>
        <linearGradient id={frameId} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#f1ede7" />
          <stop offset="1" stopColor="#8b857d" />
        </linearGradient>
        <filter id={emberId} x="-50%" y="-50%" width="200%" height="200%">
          <feGaussianBlur stdDeviation="2.2" result="b" />
          <feMerge><feMergeNode in="b" /><feMergeNode in="SourceGraphic" /></feMerge>
        </filter>
        <filter id={cyanId} x="-50%" y="-50%" width="200%" height="200%">
          <feGaussianBlur stdDeviation="2.2" result="b" />
          <feMerge><feMergeNode in="b" /><feMergeNode in="SourceGraphic" /></feMerge>
        </filter>
      </defs>

      {/* circuit base (isometric plate) */}
      <g data-logo-part="base" fill="none" stroke={`url(#${frameId})`} strokeWidth="1.6" strokeLinejoin="round" strokeLinecap="round" opacity="0.9">
        <path d="M60 112 L14 86 L60 60 L106 86 Z" />
        <path d="M14 86 V80 L60 54 L106 80 V86" opacity="0.5" />
        {/* traces */}
        <path d="M30 86 h-14 M24 90 l-10 4 M96 90 l10 4 M90 86 h14" opacity="0.6" />
        <path d="M44 100 l-8 6 M76 100 l8 6 M60 104 v8" opacity="0.6" />
      </g>

      {/* tower frame (3 visible faces, 4 floors) */}
      <g data-logo-part="frame" fill="none" stroke={`url(#${frameId})`} strokeWidth="1.8" strokeLinejoin="round" strokeLinecap="round">
        {/* verticals */}
        <path d="M30 34 V78" />
        <path d="M60 50 V94" />
        <path d="M90 34 V78" />
        <path d="M60 18 V62" opacity="0.55" />
        {/* top face */}
        <path d="M60 18 L90 34 L60 50 L30 34 Z" />
        {/* floor lines left */}
        <path d="M30 45 L60 61 M30 56 L60 72 M30 67 L60 83 M30 78 L60 94" />
        {/* floor lines right */}
        <path d="M90 45 L60 61 M90 56 L60 72 M90 67 L60 83 M90 78 L60 94" />
        {/* mullions */}
        <path d="M45 42 V86 M75 42 V86" opacity="0.5" />
      </g>

      {/* D on the left face (ember) */}
      <g data-logo-part="d" fill="none" stroke="#fb923c" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" filter={`url(#${emberId})`} transform="skewY(28)">
        <path d="M37 24 V46 H43 C50 46 53 42 53 35 C53 28 50 24 43 24 Z" />
      </g>
      {/* B on the right face (cyan) */}
      <g data-logo-part="b" fill="none" stroke="#22d3ee" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" filter={`url(#${cyanId})`} transform="skewY(-28)">
        <path d="M68 70 V92 H76 C80 92 82 90 82 87 C82 84 80 82 77 81 C80 80 81 78 81 76 C81 73 79 70 75 70 Z M68 81 H77" />
      </g>
    </svg>
  );
}

export function Wordmark({ className, tagline }: { className?: string; tagline?: string }) {
  return (
    <span className={cn("flex flex-col leading-none", className)} dir="ltr">
      <span className="font-display text-[19px] font-bold tracking-wide">
        <span className="text-ember-400">DEEB</span> <span className="text-cyan-300">BIM</span>
      </span>
      {tagline ? <span className="mt-1 text-[10.5px] font-medium tracking-[0.12em] text-fg-3 uppercase">{tagline}</span> : null}
    </span>
  );
}
