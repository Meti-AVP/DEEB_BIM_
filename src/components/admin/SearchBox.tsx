"use client";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { Icon } from "@/components/site/Icons";
import { useDict } from "@/components/site/LocaleProvider";

/** Debounced search box that writes `?q=` to the URL (resets page). */
export function SearchBox({ placeholder, param = "q", initial = "" }: { placeholder?: string; param?: string; initial?: string }) {
  const dict = useDict();
  const router = useRouter();
  const pathname = usePathname();
  const search = useSearchParams();
  const [value, setValue] = useState(initial);
  const [pending, start] = useTransition();
  const last = useRef(initial);

  useEffect(() => {
    if (value === last.current) return;
    const t = window.setTimeout(() => {
      last.current = value;
      const sp = new URLSearchParams(search?.toString());
      if (value.trim()) sp.set(param, value.trim());
      else sp.delete(param);
      sp.delete("page");
      start(() => router.replace(`${pathname}${sp.size ? `?${sp}` : ""}`, { scroll: false }));
    }, 350);
    return () => window.clearTimeout(t);
  }, [value, param, pathname, router, search]);

  return (
    <label className="relative block w-full sm:w-72">
      <span className="sr-only">{dict.common.search}</span>
      <Icon name="search" size={16} className="pointer-events-none absolute top-1/2 start-3.5 -translate-y-1/2 text-fg-3" />
      <input type="search" className="input h-11 ps-10" placeholder={placeholder ?? dict.admin.ui.search} value={value} onChange={(e) => setValue(e.target.value)} aria-busy={pending} />
    </label>
  );
}
