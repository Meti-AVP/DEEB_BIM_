"use client";
import { useRef, type ReactNode, type ElementType } from "react";
import { gsap, useGSAP, ScrollTrigger, prefersReducedMotion } from "@/lib/gsap";

type Props = {
  children: ReactNode;
  as?: ElementType;
  className?: string;
  /** stagger direct children instead of the wrapper */
  stagger?: boolean;
  delay?: number;
  y?: number;
  once?: boolean;
  id?: string;
  /**
   * Above-the-fold / LCP content: never hidden before hydration (no `data-reveal`, no opacity 0);
   * only a soft y-drift plays on mount so the browser can paint it immediately.
   */
  immediate?: boolean;
};

/**
 * Scroll-reveal wrapper: y (+ blur on fine pointers) → clear with expo.out. Honors reduced motion.
 * Without JS the content is simply visible: `.js [data-reveal]` (globals.css) only applies once the
 * inline script in the root layout has flagged that scripting is available.
 */
export function Reveal({ children, as: Tag = "div", className, stagger = false, delay = 0, y = 28, once = true, id, immediate = false }: Props) {
  const ref = useRef<HTMLElement>(null);
  useGSAP(
    () => {
      const el = ref.current;
      if (!el) return;
      const targets = stagger ? Array.from(el.children) : [el];
      if (prefersReducedMotion()) {
        gsap.set(targets, { opacity: 1, y: 0, clearProps: "filter" });
        el.removeAttribute("data-reveal");
        return;
      }
      if (immediate) {
        gsap.fromTo(targets, { y: Math.min(y, 16) }, { y: 0, duration: 0.9, ease: "expo.out", delay, clearProps: "transform" });
        return;
      }
      // blur is expensive on large composited grids and on mobile GPUs (and it disables backdrop-filter on glass
      // cards underneath while it runs) — keep it for single text blocks on fine-pointer devices only.
      const useBlur = !stagger && window.matchMedia("(pointer: fine)").matches;
      gsap.set(targets, { opacity: 0, y, ...(useBlur ? { filter: "blur(6px)" } : {}) });
      el.removeAttribute("data-reveal");
      gsap.to(targets, {
        opacity: 1,
        y: 0,
        ...(useBlur ? { filter: "blur(0px)" } : {}),
        duration: 0.9,
        ease: "expo.out",
        delay,
        stagger: stagger ? { each: 0.08, from: "start" } : 0,
        clearProps: "filter,transform",
        scrollTrigger: { trigger: el, start: "top 86%", once, toggleActions: once ? "play none none none" : "play none none reverse" },
      });
    },
    { scope: ref },
  );
  return (
    <Tag ref={ref} className={className} data-reveal={immediate ? undefined : ""} id={id}>
      {children}
    </Tag>
  );
}

export function refreshScroll() {
  ScrollTrigger.refresh();
}
