"use client";
import { useEffect, useState } from "react";
import { Icon } from "@/components/site/Icons";
import { useDict } from "@/components/site/LocaleProvider";
import { cn } from "@/lib/utils";

export function CopyButton({ value, label, className, iconOnly }: { value: string; label?: string; className?: string; iconOnly?: boolean }) {
  const dict = useDict();
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    if (!copied) return;
    const t = window.setTimeout(() => setCopied(false), 1800);
    return () => window.clearTimeout(t);
  }, [copied]);
  async function copy() {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
    } catch {
      /* clipboard unavailable */
    }
  }
  const text = copied ? dict.common.copied : (label ?? dict.common.copy);
  return (
    <button type="button" onClick={copy} className={cn("btn btn-secondary btn-sm", iconOnly && "btn-icon", className)} aria-label={iconOnly ? text : undefined} aria-live="polite">
      <Icon name={copied ? "check" : "copy"} size={15} className={copied ? "text-success" : undefined} />
      {iconOnly ? null : text}
    </button>
  );
}
