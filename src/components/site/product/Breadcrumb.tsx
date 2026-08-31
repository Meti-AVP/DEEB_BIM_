import Link from "next/link";
import { Icon } from "@/components/site/Icons";

export type Crumb = { href?: string; label: string };

export function Breadcrumb({ items, label }: { items: Crumb[]; label: string }) {
  return (
    <nav aria-label={label} className="text-[13px] text-fg-3">
      <ol className="flex flex-wrap items-center gap-1.5">
        {items.map((c, i) => {
          const last = i === items.length - 1;
          return (
            <li key={`${c.label}-${i}`} className="inline-flex min-w-0 items-center gap-1.5">
              {c.href && !last ? (
                <Link href={c.href} className="transition hover:text-brand-300">
                  {c.label}
                </Link>
              ) : (
                <span className={last ? "truncate text-fg-2" : ""} aria-current={last ? "page" : undefined}>
                  {c.label}
                </span>
              )}
              {!last ? <Icon name="chevron-right" size={13} className="shrink-0 text-fg-4 rtl:-scale-x-100" /> : null}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
