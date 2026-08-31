"use client";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useId, useTransition } from "react";

/** Select that writes its value to a URL search param (resets page). */
export function FilterSelect({ param, value, label, options }: { param: string; value: string; label: string; options: { value: string; label: string }[] }) {
  const router = useRouter();
  const pathname = usePathname();
  const search = useSearchParams();
  const [pending, start] = useTransition();
  const id = useId();
  return (
    <label className="flex items-center gap-2 text-[13px] text-fg-3">
      <span className="sr-only sm:not-sr-only" id={id}>
        {label}
      </span>
      <select
        aria-labelledby={id}
        className="select h-11 min-w-[160px] text-[14px]"
        value={value}
        aria-busy={pending}
        onChange={(e) => {
          const sp = new URLSearchParams(search?.toString());
          if (e.target.value) sp.set(param, e.target.value);
          else sp.delete(param);
          sp.delete("page");
          start(() => router.replace(`${pathname}${sp.size ? `?${sp}` : ""}`, { scroll: false }));
        }}
      >
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </label>
  );
}
