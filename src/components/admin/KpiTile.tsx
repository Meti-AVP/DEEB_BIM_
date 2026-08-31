import { Icon, type IconName } from "@/components/site/Icons";
import { cn } from "@/lib/utils";

export function KpiTile({
  label,
  value,
  icon,
  accent = "brand",
  delta,
  deltaLabel,
  noPrevLabel,
  hint,
}: {
  label: string;
  value: string;
  icon: IconName;
  accent?: "brand" | "cyan" | "green";
  /** percentage delta vs previous period; null hides the delta */
  delta: number | null;
  deltaLabel: string;
  noPrevLabel: string;
  hint?: string;
}) {
  const up = delta !== null && delta > 0;
  const down = delta !== null && delta < 0;
  return (
    <div className="card relative overflow-hidden p-5">
      <span className={cn("kpi-accent", accent === "cyan" ? "kpi-cyan" : accent === "green" ? "kpi-green" : "kpi-brand")} aria-hidden="true" />
      <div className="flex items-start justify-between gap-3">
        <p className="text-[12px] font-semibold uppercase tracking-[0.08em] text-fg-3 rtl:text-[13px] rtl:normal-case rtl:tracking-normal">{label}</p>
        <span className={cn("grid h-10 w-10 shrink-0 place-items-center rounded-full border", accent === "cyan" ? "border-cyan-400/30 bg-cyan-400/10 text-cyan-300" : accent === "green" ? "border-success/30 bg-success/10 text-success" : "border-brand-400/30 bg-brand-500/15 text-brand-300")}>
          <Icon name={icon} size={18} />
        </span>
      </div>
      <p className="mt-3 font-display text-[clamp(28px,3vw,40px)] font-bold leading-none tracking-tight text-fg tnum rtl:tracking-normal" dir="ltr">
        {value}
      </p>
      <p className="mt-3 flex items-center gap-1.5 text-[12.5px] text-fg-3">
        {delta === null ? (
          <span>{hint ?? noPrevLabel}</span>
        ) : (
          <>
            <span className={cn("inline-flex items-center gap-0.5 font-semibold tnum", up ? "text-success" : down ? "text-danger" : "text-fg-2")} dir="ltr">
              <Icon name="arrow" size={13} className={cn(up ? "-rotate-90" : down ? "rotate-90" : "opacity-0")} />
              {Math.abs(delta).toFixed(1)}%
            </span>
            <span>{deltaLabel}</span>
          </>
        )}
      </p>
    </div>
  );
}
