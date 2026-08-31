"use client";
import { useRef } from "react";
import { gsap, useGSAP, prefersReducedMotion } from "@/lib/gsap";
import { useLocale } from "@/components/site/LocaleProvider";
import { fmtNumber } from "@/i18n/config";

/** Counts from 0 to `value` when scrolled into view. SSR renders the final value (no JS → correct number). */
export function CountUp({ value, suffix = "", prefix = "", className, duration = 1.6 }: { value: number; suffix?: string; prefix?: string; className?: string; duration?: number }) {
  const ref = useRef<HTMLSpanElement>(null);
  const { locale } = useLocale();
  useGSAP(
    () => {
      const el = ref.current;
      if (!el) return;
      const fmt = (n: number) => `${prefix}${fmtNumber(locale, Math.round(n))}${suffix}`;
      if (prefersReducedMotion()) {
        el.textContent = fmt(value);
        return;
      }
      // start at 0 right away so there is no "12 → 0 → 12" flicker when the trigger fires
      el.textContent = fmt(0);
      const obj = { v: 0 };
      gsap.fromTo(
        obj,
        { v: 0 },
        {
          v: value,
          duration,
          ease: "power3.out",
          snap: { v: 1 },
          immediateRender: true,
          onUpdate: () => {
            el.textContent = fmt(obj.v);
          },
          scrollTrigger: { trigger: el, start: "top 90%", once: true },
        },
      );
    },
    { scope: ref, dependencies: [value, locale] },
  );
  return (
    <span ref={ref} className={className}>
      {prefix}
      {fmtNumber(locale, value)}
      {suffix}
    </span>
  );
}
