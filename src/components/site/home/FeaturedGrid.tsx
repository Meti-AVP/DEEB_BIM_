import Link from "next/link";
import type { Locale } from "@/i18n/config";
import { withLocale } from "@/i18n/config";
import type { Dictionary } from "@/i18n/dictionaries/en";
import type { AddinView } from "@/lib/data/addins";
import { Reveal } from "@/components/motion/Reveal";
import { Icon } from "@/components/site/Icons";
import { AddinCard } from "@/components/site/catalog/AddinCard";

export function FeaturedGrid({ locale, dict, addins }: { locale: Locale; dict: Dictionary; addins: AddinView[] }) {
  if (!addins.length) return null;
  return (
    <section className="section" aria-labelledby="featured-title">
      <div className="container-x">
        <Reveal className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
          <div className="max-w-xl">
            <p className="eyebrow">{dict.home.featuredEyebrow}</p>
            <h2 id="featured-title" className="h-section mt-3">
              {dict.home.featuredTitle}
            </h2>
            <p className="lead mt-3">{dict.home.featuredSub}</p>
          </div>
          <Link href={withLocale(locale, "/addins")} className="btn btn-secondary self-start sm:self-auto">
            {dict.common.viewAll}
            <Icon name="arrow" size={16} className="rtl:-scale-x-100" />
          </Link>
        </Reveal>

        <Reveal stagger className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-4 lg:gap-6">
          {addins.map((a, i) => (
            <AddinCard key={a.id} addin={a} locale={locale} dict={dict} priority={i < 2} />
          ))}
        </Reveal>
      </div>
    </section>
  );
}
