import Link from "next/link";
import type { Category } from "@/db/schema";
import type { Locale } from "@/i18n/config";
import { withLocale } from "@/i18n/config";
import type { Dictionary } from "@/i18n/dictionaries/en";
import { Icon } from "@/components/site/Icons";
import { categoryIcon } from "@/components/site/home/Categories";
import { cn } from "@/lib/utils";

type Props = {
  locale: Locale;
  dict: Dictionary;
  categories: Category[];
  active?: string;
  /** current query params to preserve when switching category */
  q?: string;
  sort?: string;
};

export function CategoryChips({ locale, dict, categories, active, q, sort }: Props) {
  const href = (slug?: string) => {
    const sp = new URLSearchParams();
    if (q) sp.set("q", q);
    if (slug) sp.set("category", slug);
    if (sort && sort !== "featured") sp.set("sort", sort);
    const qs = sp.toString();
    return withLocale(locale, qs ? `/addins?${qs}` : "/addins");
  };
  const chip = (isActive: boolean) =>
    cn(
      "inline-flex h-10 shrink-0 items-center gap-2 rounded-full border px-4 text-[13.5px] font-medium transition-colors",
      isActive
        ? "border-brand-400/50 bg-brand-500/18 text-fg shadow-[var(--shadow-glow)]"
        : "border-[var(--line-1)] bg-surface-1/60 text-fg-2 hover:border-[var(--line-2)] hover:text-fg",
    );

  return (
    <nav aria-label={dict.catalog.category} className="scroll-x no-scrollbar -mx-4 flex gap-2 px-4 py-1 md:mx-0 md:flex-wrap md:px-0">
      <Link href={href()} className={chip(!active)} aria-current={!active ? "page" : undefined} scroll={false}>
        <Icon name="grid" size={14} />
        {dict.common.all}
      </Link>
      {categories.map((c) => {
        const isActive = active === c.slug;
        const name = locale === "ar" && c.nameAr ? c.nameAr : c.nameEn;
        return (
          <Link key={c.id} href={href(c.slug)} className={chip(isActive)} aria-current={isActive ? "page" : undefined} scroll={false}>
            <Icon name={categoryIcon(c.icon)} size={14} className={isActive ? "text-brand-300" : "text-fg-3"} />
            {name}
          </Link>
        );
      })}
    </nav>
  );
}
