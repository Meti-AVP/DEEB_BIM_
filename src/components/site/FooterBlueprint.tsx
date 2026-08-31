"use client";
import { useRef } from "react";
import { gsap, useGSAP, prefersReducedMotion } from "@/lib/gsap";

/** Huge faint dashed wireframe of the tower behind the footer; strokes complete on scroll. */
export function FooterBlueprint() {
  const ref = useRef<SVGSVGElement>(null);
  useGSAP(
    () => {
      const svg = ref.current;
      if (!svg) return;
      const paths = svg.querySelectorAll<SVGPathElement>("path");
      if (prefersReducedMotion()) return;
      paths.forEach((p) => {
        const len = p.getTotalLength();
        gsap.set(p, { strokeDasharray: len, strokeDashoffset: len });
      });
      gsap.to(paths, {
        strokeDashoffset: 0,
        duration: 2.2,
        ease: "power2.out",
        stagger: 0.06,
        scrollTrigger: { trigger: svg, start: "top 95%", once: true },
      });
    },
    { scope: ref },
  );
  return (
    <svg
      ref={ref}
      viewBox="0 0 120 120"
      className="pointer-events-none absolute -bottom-24 end-[-40px] h-[520px] w-[520px] opacity-[0.10] md:end-10"
      fill="none"
      stroke="#ffa07f"
      strokeWidth="0.6"
      strokeLinejoin="round"
      strokeLinecap="round"
      aria-hidden="true"
    >
      <path d="M60 112 L14 86 L60 60 L106 86 Z" />
      <path d="M30 34 V78 M60 50 V94 M90 34 V78 M60 18 V62" />
      <path d="M60 18 L90 34 L60 50 L30 34 Z" />
      <path d="M30 45 L60 61 M30 56 L60 72 M30 67 L60 83 M30 78 L60 94" />
      <path d="M90 45 L60 61 M90 56 L60 72 M90 67 L60 83 M90 78 L60 94" />
      <path d="M45 42 V86 M75 42 V86" />
      <path d="M30 86 h-14 M24 90 l-10 4 M96 90 l10 4 M90 86 h14 M44 100 l-8 6 M76 100 l8 6 M60 104 v8" />
    </svg>
  );
}
