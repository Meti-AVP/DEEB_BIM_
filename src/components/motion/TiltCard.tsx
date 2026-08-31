"use client";
import { useRef, type ReactNode, type CSSProperties } from "react";
import { gsap, useGSAP, prefersReducedMotion } from "@/lib/gsap";
import { cn } from "@/lib/utils";

/**
 * Glass card with cursor-follow sheen (--mx/--my) and subtle 3D tilt.
 * Works as a plain card on touch devices / reduced motion.
 *
 * GSAP owns `transform` here (tilt + lift); `.card` only transitions border/shadow/translate, so the
 * tilt never fights a CSS transition and the hover lift is animated by GSAP on fine pointers.
 */
export function TiltCard({
  children,
  className,
  tilt = 6,
  style,
  as: Tag = "div",
  href,
  ...rest
}: {
  children: ReactNode;
  className?: string;
  tilt?: number;
  style?: CSSProperties;
  as?: "div" | "article" | "a";
  href?: string;
} & Record<string, unknown>) {
  const ref = useRef<HTMLElement>(null);
  useGSAP(
    () => {
      const el = ref.current;
      if (!el || prefersReducedMotion() || !window.matchMedia("(pointer: fine)").matches) return;
      // CSS handles the lift on touch (`.card-hover:hover { translate }`); on fine pointers GSAP does it.
      el.style.translate = "0 0";
      gsap.set(el, { transformPerspective: 900, transformStyle: "preserve-3d", y: 0 });
      const rx = gsap.quickTo(el, "rotationX", { duration: 0.5, ease: "power3.out" });
      const ry = gsap.quickTo(el, "rotationY", { duration: 0.5, ease: "power3.out" });
      const move = (e: MouseEvent) => {
        const r = el.getBoundingClientRect();
        const px = (e.clientX - r.left) / r.width;
        const py = (e.clientY - r.top) / r.height;
        el.style.setProperty("--mx", `${px * 100}%`);
        el.style.setProperty("--my", `${py * 100}%`);
        ry((px - 0.5) * tilt * 2);
        rx((0.5 - py) * tilt * 2);
      };
      const enter = () => gsap.to(el, { y: -4, duration: 0.4, ease: "expo.out", overwrite: "auto" });
      const leave = () => {
        rx(0);
        ry(0);
        gsap.to(el, { y: 0, duration: 0.5, ease: "expo.out", overwrite: "auto" });
      };
      el.addEventListener("mouseenter", enter);
      el.addEventListener("mousemove", move);
      el.addEventListener("mouseleave", leave);
      return () => {
        el.removeEventListener("mouseenter", enter);
        el.removeEventListener("mousemove", move);
        el.removeEventListener("mouseleave", leave);
        el.style.translate = "";
      };
    },
    { scope: ref },
  );
  const Comp = Tag as ElementTypeLike;
  return (
    <Comp ref={ref} href={href} className={cn("card card-hover card-sheen will-change-transform", className)} style={style} {...rest}>
      {children}
    </Comp>
  );
}
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type ElementTypeLike = any;
