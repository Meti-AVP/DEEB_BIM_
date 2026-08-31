"use client";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { useLocale } from "./LocaleProvider";
import { Icon } from "./Icons";
import { stripLocale, withLocale } from "@/i18n/config";
import { cn } from "@/lib/utils";

/** Compact language pill (globe + target language); keeps path + query string. */
export function LangSwitch({ className }: { className?: string }) {
  const { locale, dict } = useLocale();
  const pathname = usePathname();
  const search = useSearchParams();
  const other = locale === "ar" ? "en" : "ar";
  const qs = search?.toString();
  const href = withLocale(other, stripLocale(pathname || "/")) + (qs ? `?${qs}` : "");
  return (
    <Link
      href={href}
      hrefLang={other}
      lang={other}
      className={cn(
        "inline-flex h-9 items-center gap-1.5 rounded-full border border-[var(--line-2)] bg-brand-500/8 ps-2.5 pe-3 text-[13px] font-semibold text-fg-2 transition-colors duration-200 hover:border-[var(--line-3)] hover:bg-brand-500/14 hover:text-brand-200",
        className,
      )}
      aria-label={`${dict.common.language}: ${dict.common.switchTo}`}
    >
      <Icon name="globe" size={15} className="text-brand-300" />
      <span dir={other === "ar" ? "rtl" : "ltr"}>{dict.common.switchTo}</span>
    </Link>
  );
}
