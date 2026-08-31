"use client";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { useDict } from "@/components/site/LocaleProvider";
import { Icon } from "@/components/site/Icons";

/** Debounced search that writes `q` to the URL (router.replace) and preserves other params. */
export function SearchBox({ initial }: { initial: string }) {
  const dict = useDict();
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const [value, setValue] = useState(initial);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  // keep local state in sync when the URL changes externally (chips, back button)
  const [lastInitial, setLastInitial] = useState(initial);
  if (lastInitial !== initial) {
    setLastInitial(initial);
    setValue(initial);
  }

  const commit = (next: string) => {
    const sp = new URLSearchParams(params.toString());
    const trimmed = next.trim();
    if (trimmed) sp.set("q", trimmed);
    else sp.delete("q");
    const qs = sp.toString();
    router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
  };

  useEffect(() => {
    return () => {
      if (timer.current) clearTimeout(timer.current);
    };
  }, []);

  const onChange = (next: string) => {
    setValue(next);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => commit(next), 250);
  };

  const clear = () => {
    if (timer.current) clearTimeout(timer.current);
    setValue("");
    commit("");
    inputRef.current?.focus();
  };

  return (
    <div className="relative w-full">
      <label htmlFor="catalog-search" className="sr-only">
        {dict.catalog.searchLabel}
      </label>
      <Icon name="search" size={18} className="pointer-events-none absolute start-4 top-1/2 -translate-y-1/2 text-fg-3" />
      <input
        ref={inputRef}
        id="catalog-search"
        type="search"
        inputMode="search"
        autoComplete="off"
        enterKeyHint="search"
        className="input ps-11 pe-11"
        placeholder={dict.catalog.searchPlaceholder}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            e.preventDefault();
            if (timer.current) clearTimeout(timer.current);
            commit(value);
          }
        }}
      />
      {value ? (
        <button
          type="button"
          onClick={clear}
          aria-label={dict.catalog.clearSearch}
          className="absolute end-2 top-1/2 grid h-8 w-8 -translate-y-1/2 place-items-center rounded-lg text-fg-3 transition hover:bg-brand-500/12 hover:text-fg"
        >
          <Icon name="close" size={16} />
        </button>
      ) : null}
    </div>
  );
}
