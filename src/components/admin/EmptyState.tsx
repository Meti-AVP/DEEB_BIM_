import type { ReactNode } from "react";
import { Icon, type IconName } from "@/components/site/Icons";
import { cn } from "@/lib/utils";

export function EmptyState({ icon = "inbox", title, hint, action, className, compact }: { icon?: IconName; title: string; hint?: string; action?: ReactNode; className?: string; compact?: boolean }) {
  return (
    <div className={cn("flex flex-col items-center justify-center text-center", compact ? "px-4 py-8" : "px-6 py-14", className)}>
      <span className="grid h-12 w-12 place-items-center rounded-2xl border border-brand-400/20 bg-brand-500/10 text-brand-300">
        <Icon name={icon} size={22} />
      </span>
      <p className="mt-4 font-semibold text-fg">{title}</p>
      {hint ? <p className="mt-1 max-w-md text-[13.5px] text-fg-3">{hint}</p> : null}
      {action ? <div className="mt-5">{action}</div> : null}
    </div>
  );
}
