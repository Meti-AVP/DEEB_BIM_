"use client";
import { useEffect, useRef, useState } from "react";
import { gsap } from "@/lib/gsap";

/**
 * Custom pointer — desktop only (fine pointer + hover, never under reduced motion).
 * 6px orange dot follows instantly; 34px ring lerps behind it (gsap.quickTo, 0.18s) and grows to 56px
 * over interactive elements, flips to ink over solid-orange surfaces, shows an arrow over external links,
 * shrinks on press, hides when the pointer leaves the window or sits over a text field / while selecting text.
 * Purely visual: fixed, pointer-events none, z-index 200, no layout impact. Native cursor comes back on inputs.
 */
const INTERACTIVE = 'a,button,[role="button"],label,summary,.card-hover,[data-cursor="hover"]';
const NATIVE = 'input,textarea,select,[contenteditable="true"],[contenteditable=""]';
const ON_BRAND = ".btn-primary,.badge-ember,.btn-cyan";
const EXTERNAL = 'a[target="_blank"],a[rel~="noopener"],a[data-external]';

export function Cursor() {
  const [enabled, setEnabled] = useState(false);
  const layer = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const mq = window.matchMedia("(pointer: fine) and (hover: hover) and (prefers-reduced-motion: no-preference)");
    const update = () => setEnabled(mq.matches);
    update();
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, []);

  useEffect(() => {
    const root = layer.current;
    if (!enabled || !root) return;
    const html = document.documentElement;
    const dot = root.querySelector<HTMLElement>(".cursor-dot");
    const ring = root.querySelector<HTMLElement>(".cursor-ring");
    if (!dot || !ring) return;

    html.classList.add("has-cursor");
    root.dataset.hidden = "true";
    const ringX = gsap.quickTo(ring, "x", { duration: 0.18, ease: "power3.out" });
    const ringY = gsap.quickTo(ring, "y", { duration: 0.18, ease: "power3.out" });
    let seen = false;
    let selecting = false;

    const classify = (target: EventTarget | null) => {
      const el = target instanceof Element ? target : null;
      if (!el) return;
      if (el.closest(NATIVE)) {
        root.dataset.state = "native";
        root.dataset.onBrand = "false";
        return;
      }
      const hit = el.closest(INTERACTIVE);
      const external = hit ? hit.matches(EXTERNAL) : false;
      root.dataset.state = external ? "external" : hit ? "hover" : "idle";
      root.dataset.onBrand = el.closest(ON_BRAND) ? "true" : "false";
    };

    const onMove = (e: MouseEvent) => {
      if (!seen) {
        seen = true;
        gsap.set(ring, { x: e.clientX, y: e.clientY });
      }
      gsap.set(dot, { x: e.clientX, y: e.clientY });
      ringX(e.clientX);
      ringY(e.clientY);
      if (root.dataset.hidden === "true" && !selecting) root.dataset.hidden = "false";
    };
    const onOver = (e: MouseEvent) => classify(e.target);
    const onDown = (e: MouseEvent) => {
      root.dataset.press = "true";
      gsap.to(ring, { scale: 0.8, duration: 0.2, ease: "power2.out" });
      // selecting text: pressing on non-interactive content and dragging
      const el = e.target instanceof Element ? e.target : null;
      if (e.button === 0 && el && !el.closest(INTERACTIVE) && !el.closest(NATIVE)) {
        const onDrag = () => {
          const sel = window.getSelection();
          if (sel && !sel.isCollapsed) {
            selecting = true;
            html.classList.add("is-selecting");
            root.dataset.hidden = "true";
          }
        };
        const stop = () => {
          window.removeEventListener("mousemove", onDrag);
          window.removeEventListener("mouseup", stop);
          selecting = false;
          html.classList.remove("is-selecting");
          root.dataset.hidden = "false";
        };
        window.addEventListener("mousemove", onDrag);
        window.addEventListener("mouseup", stop);
      }
    };
    const onUp = () => {
      root.dataset.press = "false";
      gsap.to(ring, { scale: 1, duration: 0.35, ease: "back.out(2)" });
    };
    const onLeave = (e: MouseEvent) => {
      if (e.relatedTarget === null) root.dataset.hidden = "true";
    };
    const onEnter = () => {
      if (!selecting) root.dataset.hidden = "false";
    };
    const onBlur = () => (root.dataset.hidden = "true");
    const onVisibility = () => {
      if (document.hidden) root.dataset.hidden = "true";
    };

    document.addEventListener("mousemove", onMove, { passive: true });
    document.addEventListener("mouseover", onOver, { passive: true });
    document.addEventListener("mousedown", onDown);
    document.addEventListener("mouseup", onUp);
    document.addEventListener("mouseout", onLeave);
    document.addEventListener("mouseenter", onEnter);
    window.addEventListener("blur", onBlur);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      html.classList.remove("has-cursor", "is-selecting");
      document.removeEventListener("mousemove", onMove);
      document.removeEventListener("mouseover", onOver);
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("mouseup", onUp);
      document.removeEventListener("mouseout", onLeave);
      document.removeEventListener("mouseenter", onEnter);
      window.removeEventListener("blur", onBlur);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [enabled]);

  if (!enabled) return null;
  return (
    <div ref={layer} className="cursor-layer" data-hidden="true" data-state="idle" aria-hidden="true">
      <div className="cursor-ring">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M7 17 17 7M8 7h9v9" />
        </svg>
      </div>
      <div className="cursor-dot" />
    </div>
  );
}
