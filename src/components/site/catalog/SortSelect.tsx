"use client";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useDict } from "@/components/site/LocaleProvider";

export type SortKey = "featured" | "newest" | "name";

export function SortSelect({ value }: { value: SortKey }) {
  const dict = useDict();
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();

  const onChange = (next: string) => {
    const sp = new URLSearchParams(params.toString());
    if (next && next !== "featured") sp.set("sort", next);
    else sp.delete("sort");
    const qs = sp.toString();
    router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
  };

  return (
    <div className="flex items-center gap-2">
      <label htmlFor="catalog-sort" className="hidden text-[13px] font-medium text-fg-3 sm:block">
        {dict.catalog.sort}
      </label>
      <select id="catalog-sort" className="select h-11 w-full min-w-[160px] text-[14px] sm:w-auto" value={value} onChange={(e) => onChange(e.target.value)} aria-label={dict.catalog.sort}>
        <option value="featured">{dict.catalog.sortFeatured}</option>
        <option value="newest">{dict.catalog.sortNewest}</option>
        <option value="name">{dict.catalog.sortName}</option>
      </select>
    </div>
  );
}
