"use client";
import { useRef } from "react";
import { gsap, useGSAP } from "@/lib/gsap";
import { LogoMark } from "./Logo";

/**
 * First-visit loader: the logo draws itself (strokes), D/B pop with glows, curtain lifts.
 *
 * Gating happens BEFORE first paint: the inline script in the root layout adds `.loader` to <html>
 * once per browser session (and never for reduced motion), so the overlay is already covering the page
 * in the server HTML — no flash of the hero underneath. Total run ≈1.6s, hard-capped at 2.2s.
 */
export function Loader() {
  const ref = useRef<HTMLDivElement>(null);

  useGSAP(
    () => {
      const root = ref.current;
      if (!root || !document.documentElement.classList.contains("loader")) return;
      const svg = root.querySelector("svg");
      const done = () => {
        gsap.set(root, { display: "none" });
        document.documentElement.classList.remove("loader");
      };
      if (!svg) {
        done();
        return;
      }
      const frame = svg.querySelectorAll<SVGPathElement>('[data-logo-part="frame"] path, [data-logo-part="base"] path');
      const d = svg.querySelector<SVGGElement>('[data-logo-part="d"]');
      const b = svg.querySelector<SVGGElement>('[data-logo-part="b"]');
      frame.forEach((p) => {
        const len = p.getTotalLength();
        gsap.set(p, { strokeDasharray: len, strokeDashoffset: len });
      });
      gsap.set([d, b], { opacity: 0, scale: 0.6, transformOrigin: "50% 50%" });
      const tl = gsap.timeline({ defaults: { ease: "power2.inOut" }, onComplete: done });
      tl.to(frame, { strokeDashoffset: 0, duration: 0.8, stagger: 0.02 })
        .to(d, { opacity: 1, scale: 1, duration: 0.35, ease: "back.out(1.6)" }, "-=0.3")
        .to(b, { opacity: 1, scale: 1, duration: 0.35, ease: "back.out(1.6)" }, "-=0.25")
        .to(root.querySelector("[data-bar]"), { scaleX: 1, duration: 0.4, ease: "expo.out" }, "-=0.3")
        .to(root, { clipPath: "inset(0 0 100% 0)", duration: 0.5, ease: "expo.inOut" }, "+=0.05");
      const failsafe = setTimeout(() => {
        tl.kill();
        done();
      }, 2200);
      return () => clearTimeout(failsafe);
    },
    { scope: ref },
  );

  return (
    <div
      ref={ref}
      className="fixed inset-0 z-[100] hidden place-items-center bg-surface-0 [.loader_&]:grid"
      style={{ clipPath: "inset(0 0 0 0)" }}
      aria-hidden="true"
    >
      <div className="ambient" />
      <div className="relative flex flex-col items-center">
        <div aria-hidden="true" className="pointer-events-none absolute left-1/2 top-1/2 h-[320px] w-[320px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-[radial-gradient(circle,rgba(255,90,42,0.22),transparent_62%)]" />
        <LogoMark size={128} animated className="relative" />
        <div className="relative mt-6 h-[3px] w-44 overflow-hidden rounded-full bg-brand-500/12 ring-1 ring-inset ring-brand-400/15">
          <div data-bar className="h-full w-full origin-left scale-x-0 rounded-full bg-gradient-to-r from-brand-600 via-brand-400 to-brand-200 shadow-[0_0_14px_rgba(255,90,42,0.7)] rtl:origin-right" />
        </div>
        <div className="relative mt-4 font-display text-lg font-bold tracking-[0.18em]" dir="ltr">
          <span className="text-brand-400">DEEB</span> <span className="text-cyan-300">BIM</span>
        </div>
      </div>
    </div>
  );
}
