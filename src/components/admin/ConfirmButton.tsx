"use client";
import { useEffect, useRef, useState, type ButtonHTMLAttributes, type MouseEvent, type ReactNode } from "react";
import { useDict } from "@/components/site/LocaleProvider";
import { cn } from "@/lib/utils";

/**
 * Two-step confirmation button: first click arms it (label changes, aria-live hint),
 * second click within 4s performs the real submit/onClick. Escape or blur disarms.
 */
export function ConfirmButton({ children, confirmLabel, className, onConfirm, ...rest }: { children: ReactNode; confirmLabel?: string; onConfirm?: () => void } & ButtonHTMLAttributes<HTMLButtonElement>) {
  const dict = useDict();
  const [armed, setArmed] = useState(false);
  const timer = useRef<number | null>(null);

  useEffect(() => {
    if (!armed) return;
    timer.current = window.setTimeout(() => setArmed(false), 4000);
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setArmed(false);
    window.addEventListener("keydown", onKey);
    return () => {
      if (timer.current) window.clearTimeout(timer.current);
      window.removeEventListener("keydown", onKey);
    };
  }, [armed]);

  function handleClick(e: MouseEvent<HTMLButtonElement>) {
    if (!armed) {
      e.preventDefault();
      setArmed(true);
      return;
    }
    setArmed(false);
    onConfirm?.();
    rest.onClick?.(e);
  }

  return (
    <button
      {...rest}
      type={rest.type ?? "submit"}
      onClick={handleClick}
      onBlur={() => setArmed(false)}
      aria-live="polite"
      data-armed={armed}
      className={cn(className, armed && "ring-2 ring-danger/60")}
      title={armed ? dict.admin.ui.confirmHint : rest.title}
    >
      {armed ? (confirmLabel ?? dict.common.confirm) : children}
    </button>
  );
}
