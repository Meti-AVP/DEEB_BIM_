import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export function PageHeader({ title, sub, actions, eyebrow, className }: { title: string; sub?: string; actions?: ReactNode; eyebrow?: string; className?: string }) {
  return (
    <header className={cn("mb-6 flex flex-col gap-4 sm:mb-8 sm:flex-row sm:items-end sm:justify-between", className)}>
      <div className="min-w-0">
        {eyebrow ? <p className="eyebrow mb-2">{eyebrow}</p> : null}
        <h1 className="h-display text-[clamp(26px,3.4vw,38px)] text-fg">{title}</h1>
        {sub ? <p className="mt-2 max-w-2xl text-[15px] leading-relaxed text-fg-3">{sub}</p> : null}
      </div>
      {/* min-w-0 + max-w-full: the scrollable segmented control must not stretch the header on narrow screens */}
      {actions ? <div className="flex min-w-0 max-w-full flex-wrap items-center gap-2 sm:justify-end">{actions}</div> : null}
    </header>
  );
}

export function SectionCard({ title, sub, actions, children, className, id }: { title?: string; sub?: string; actions?: ReactNode; children: ReactNode; className?: string; id?: string }) {
  return (
    // min-w-0: as a grid/flex item the card must never be widened by its content (charts, tables)
    <section id={id} className={cn("card min-w-0 p-5 sm:p-6", className)} aria-labelledby={title && id ? `${id}-title` : undefined}>
      {title || actions ? (
        <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            {title ? (
              <h2 id={id ? `${id}-title` : undefined} className="font-display text-lg font-bold text-fg">
                {title}
              </h2>
            ) : null}
            {sub ? <p className="mt-1 text-[13.5px] text-fg-3">{sub}</p> : null}
          </div>
          {actions ? <div className="flex min-w-0 max-w-full flex-wrap items-center gap-2">{actions}</div> : null}
        </div>
      ) : null}
      {children}
    </section>
  );
}
