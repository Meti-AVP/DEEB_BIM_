"use client";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useTransition } from "react";
import { useDict } from "@/components/site/LocaleProvider";
import type { RangeKey } from "@/lib/data/analytics";
import { cn } from "@/lib/utils";

const KEYS: RangeKey[] = ["today", "7d", "30d", "90d", "all"];

export function RangeSelect({ value, param = "range" }: { value: RangeKey; param?: string }) {
  const dict = useDict();
  const router = useRouter();
  const pathname = usePathname();
  const search = useSearchParams();
  const [pending, start] = useTransition();
  const labels: Record<RangeKey, string> = {
    today: dict.admin.range.today,
    "7d": dict.admin.range.d7,
    "30d": dict.admin.range.d30,
    "90d": dict.admin.range.d90,
    all: dict.admin.range.all,
  };
  function select(k: RangeKey) {
    const sp = new URLSearchParams(search?.toString());
    sp.set(param, k);
    sp.delete("page");
    start(() => router.replace(`${pathname}?${sp.toString()}`, { scroll: false }));
  }
  return (
    <div className={cn("segmented", pending && "opacity-70")} role="group" aria-label={dict.admin.ui.period} aria-busy={pending}>
      {KEYS.map((k) => (
        <button key={k} type="button" onClick={() => select(k)} aria-pressed={k === value}>
          {labels[k]}
        </button>
      ))}
    </div>
  );
}
