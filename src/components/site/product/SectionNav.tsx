"use client";
import { useEffect, useState } from "react";
import { cn } from "@/lib/utils";

export type NavItem = { id: string; label: string };

/**
 * Sticky in-page navigation that highlights the section currently in view (IntersectionObserver).
 * `orientation="row"` → horizontal chip bar (product page); `"column"` → vertical TOC (legal pages).
 */
export function SectionNav({ items, label, orientation = "row", className }: { items: NavItem[]; label: string; orientation?: "row" | "column"; className?: string }) {
  const [active, setActive] = useState<string>(items[0]?.id ?? "");

  useEffect(() => {
    if (typeof IntersectionObserver === "undefined") return;
    const els = items.map((i) => document.getElementById(i.id)).filter((el): el is HTMLElement => !!el);
    if (!els.length) return;
    const visible = new Map<string, number>();
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (e.isIntersecting) visible.set(e.target.id, e.boundingClientRect.top);
          else visible.delete(e.target.id);
        }
        if (visible.size) {
          const top = [...visible.entries()].sort((a, b) => a[1] - b[1])[0][0];
          setActive(top);
        }
      },
      { rootMargin: "-25% 0px -60% 0px", threshold: [0, 0.1, 0.5] },
    );
    els.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, [items]);

  const row = orientation === "row";
  return (
    <nav aria-label={label} className={cn(row ? "scroll-x no-scrollbar -mx-4 flex gap-1 px-4 md:mx-0 md:px-0" : "flex flex-col gap-0.5", className)}>
      {items.map((i) => {
        const isActive = active === i.id;
        return (
          <a
            key={i.id}
            href={`#${i.id}`}
            aria-current={isActive ? "location" : undefined}
            className={cn(
              "inline-flex shrink-0 items-center rounded-lg text-[13.5px] font-medium transition-colors",
              row ? "h-9 px-3" : "min-h-9 px-3 py-1.5",
              isActive ? "bg-brand-500/15 text-fg" : "text-fg-3 hover:bg-brand-500/8 hover:text-fg-2",
              !row && "border-s-2",
              !row && (isActive ? "rounded-s-none border-brand-300" : "rounded-s-none border-transparent"),
            )}
          >
            {i.label}
          </a>
        );
      })}
    </nav>
  );
}
