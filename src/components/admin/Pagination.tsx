import Link from "next/link";
import type { Dictionary } from "@/i18n/dictionaries/en";
import { fmtNumber, type Locale } from "@/i18n/config";
import { tpl } from "@/i18n";
import { DirIcon } from "@/components/site/Icons";
import type { Paged } from "@/lib/data/admin";
import { cn } from "@/lib/utils";

export function Pagination({ paged, basePath, params, locale, dict }: { paged: Paged<unknown>; basePath: string; params: Record<string, string | undefined>; locale: Locale; dict: Dictionary }) {
  if (paged.total === 0) return null;
  const from = (paged.page - 1) * paged.pageSize + 1;
  const to = Math.min(paged.total, paged.page * paged.pageSize);
  const href = (page: number) => {
    const sp = new URLSearchParams();
    for (const [k, v] of Object.entries(params)) if (v) sp.set(k, v);
    if (page > 1) sp.set("page", String(page));
    else sp.delete("page");
    const qs = sp.toString();
    return `${basePath}${qs ? `?${qs}` : ""}`;
  };
  const prevDisabled = paged.page <= 1;
  const nextDisabled = paged.page >= paged.pages;
  return (
    <nav className="mt-4 flex flex-wrap items-center justify-between gap-3 text-[13px] text-fg-3" aria-label={`${dict.admin.common.page} ${paged.page} ${dict.admin.common.of} ${paged.pages}`}>
      <span className="tnum">{tpl(dict.admin.ui.showing, { from: fmtNumber(locale, from), to: fmtNumber(locale, to), total: fmtNumber(locale, paged.total) })}</span>
      <div className="flex items-center gap-2">
        <Link href={href(paged.page - 1)} aria-disabled={prevDisabled} tabIndex={prevDisabled ? -1 : undefined} className={cn("btn btn-secondary btn-sm", prevDisabled && "pointer-events-none opacity-40")}>
          <DirIcon name="arrow" size={14} className="rotate-180" />
          {dict.admin.common.prev}
        </Link>
        <span className="tnum px-1">
          {dict.admin.common.page} {fmtNumber(locale, paged.page)} {dict.admin.common.of} {fmtNumber(locale, paged.pages)}
        </span>
        <Link href={href(paged.page + 1)} aria-disabled={nextDisabled} tabIndex={nextDisabled ? -1 : undefined} className={cn("btn btn-secondary btn-sm", nextDisabled && "pointer-events-none opacity-40")}>
          {dict.admin.common.next}
          <DirIcon name="arrow" size={14} />
        </Link>
      </div>
    </nav>
  );
}
