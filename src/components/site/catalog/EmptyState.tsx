import Link from "next/link";
import type { Locale } from "@/i18n/config";
import { withLocale } from "@/i18n/config";
import type { Dictionary } from "@/i18n/dictionaries/en";
import { Icon } from "@/components/site/Icons";
import { LogoMark } from "@/components/site/Logo";

export function EmptyState({ locale, dict }: { locale: Locale; dict: Dictionary }) {
  return (
    <div className="card flex flex-col items-center px-6 py-16 text-center sm:py-20" role="status">
      <div className="relative">
        <div aria-hidden="true" className="absolute inset-0 -z-[1] rounded-full bg-brand-500/20 blur-2xl" />
        <LogoMark size={96} className="opacity-35" />
      </div>
      <h2 className="mt-8 font-display text-[24px] font-bold">{dict.catalog.empty}</h2>
      <p className="mt-2 max-w-sm text-[14.5px] text-fg-2">{dict.catalog.emptyHint}</p>
      <Link href={withLocale(locale, "/addins")} className="btn btn-secondary mt-7">
        <Icon name="refresh" size={16} />
        {dict.catalog.clear}
      </Link>
    </div>
  );
}
