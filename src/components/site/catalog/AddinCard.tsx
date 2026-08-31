import Image from "next/image";
import type { Locale } from "@/i18n/config";
import { withLocale } from "@/i18n/config";
import type { Dictionary } from "@/i18n/dictionaries/en";
import type { AddinView } from "@/lib/data/addins";
import { TiltCard } from "@/components/motion/TiltCard";
import { Icon } from "@/components/site/Icons";
import { LogoMark } from "@/components/site/Logo";
import { cn } from "@/lib/utils";
import { isOptimizableImage } from "./imageSrc";

export function releaseBadge(status: AddinView["releaseStatus"], dict: Dictionary): { label: string; className: string } {
  switch (status) {
    case "beta":
      return { label: dict.catalog.beta, className: "badge badge-warn" };
    case "coming_soon":
      return { label: dict.catalog.comingSoon, className: "badge badge-muted" };
    default:
      return { label: dict.catalog.stable, className: "badge badge-success" };
  }
}

type Props = {
  addin: AddinView;
  locale: Locale;
  dict: Dictionary;
  /** show the single ember "Featured" badge (one accent per card) */
  showFeatured?: boolean;
  priority?: boolean;
  className?: string;
};

/**
 * Product card shared between the home page and the catalog.
 * Cover is object-cover with a bottom gradient so any 16:10-ish image reads well.
 */
export function AddinCard({ addin, locale, dict, showFeatured = true, priority = false, className }: Props) {
  const rel = releaseBadge(addin.releaseStatus, dict);
  const href = withLocale(locale, `/addins/${addin.slug}`);
  return (
    <TiltCard
      as="a"
      href={href}
      tilt={4}
      className={cn("group flex h-full flex-col overflow-hidden", className)}
      aria-label={`${addin.name} — ${dict.catalog.view}`}
    >
      <div className="relative aspect-[16/10] w-full overflow-hidden bg-surface-2">
        {addin.coverImage ? (
          <Image
            src={addin.coverImage}
            alt={addin.coverAlt}
            fill
            sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
            className="object-cover transition-transform duration-700 ease-[var(--ease-expo)] group-hover:scale-[1.04]"
            priority={priority}
            unoptimized={!isOptimizableImage(addin.coverImage)}
          />
        ) : (
          <div className="grid h-full w-full place-items-center">
            <LogoMark size={72} className="opacity-40" />
          </div>
        )}
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-surface-1 via-surface-1/30 to-transparent" aria-hidden="true" />
        <div className="absolute inset-x-4 top-4 flex items-start justify-between gap-2">
          <span className="badge">{addin.categoryName}</span>
          {showFeatured && addin.featured ? <span className="badge badge-ember">{dict.common.featured}</span> : null}
        </div>
      </div>

      <div className="flex flex-1 flex-col p-5">
        <h3 className="font-display text-[20px] font-bold leading-tight text-fg">{addin.name}</h3>
        <p className="mt-2 line-clamp-2 text-[14px] leading-relaxed text-fg-2">{addin.summary}</p>
        <div className="mt-auto flex items-center justify-between gap-3 pt-5">
          <div className="flex flex-wrap items-center gap-2">
            <span className="badge badge-cyan tnum" dir="ltr">
              v{addin.version}
            </span>
            <span className={rel.className}>
              <span className="dot" />
              {rel.label}
            </span>
          </div>
          <span className="inline-flex items-center gap-1 text-[13px] font-semibold text-brand-300">
            <span className="hidden sm:inline">{dict.catalog.view}</span>
            <Icon
              name="arrow"
              size={16}
              className="transition-transform duration-300 group-hover:translate-x-1 rtl:-scale-x-100 rtl:group-hover:-translate-x-1"
            />
          </span>
        </div>
      </div>
    </TiltCard>
  );
}
