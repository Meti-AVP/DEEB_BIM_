import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { isLocale, type Locale } from "@/i18n/config";
import { getDictionary } from "@/i18n";
import { getCatalogStats, getCategories, getFeaturedAddins, listPublishedAddins } from "@/lib/data/addins";
import { getSiteSettings } from "@/lib/settings";
import { siteUrl } from "@/lib/utils";
import { Hero } from "@/components/site/home/Hero";
import { StatsStrip } from "@/components/site/home/StatsStrip";
import { FeaturedGrid } from "@/components/site/home/FeaturedGrid";
import { Categories } from "@/components/site/home/Categories";
import { HowItWorks } from "@/components/site/home/HowItWorks";
import { FounderBand } from "@/components/site/home/FounderBand";
import { CtaBand } from "@/components/site/home/CtaBand";

type Params = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { locale } = await params;
  const l: Locale = isLocale(locale) ? locale : "en";
  const dict = await getDictionary(l);
  return {
    title: { absolute: dict.meta.defaultTitle },
    description: dict.meta.defaultDescription,
    alternates: { canonical: `/${l}`, languages: { en: "/en", ar: "/ar", "x-default": "/en" } },
  };
}

/** Distinct "Revit 20xx" years mentioned across published add-ins' compatibility strings. */
function revitYears(compat: string[][]): number[] {
  const set = new Set<number>();
  for (const list of compat) {
    for (const s of list) {
      for (const m of s.matchAll(/Revit\s*(20\d{2})/gi)) set.add(Number(m[1]));
    }
  }
  return [...set].sort((a, b) => a - b);
}

export default async function HomePage({ params }: Params) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();

  const [dict, settings, stats, categories, featured, published] = await Promise.all([
    getDictionary(locale),
    getSiteSettings(),
    getCatalogStats(),
    getCategories(),
    getFeaturedAddins(locale, 4),
    listPublishedAddins(locale),
  ]);

  // featured first, then fill up to 4 with other published add-ins so the grid never looks half-empty
  const featuredList = [...featured, ...published.filter((a) => !featured.some((f) => f.id === a.id))].slice(0, 4);
  const years = revitYears(published.map((a) => a.compatibility));
  const base = siteUrl();
  const founder = locale === "ar" && settings.about.founderNameAr ? settings.about.founderNameAr : settings.about.founderName;
  const sameAs = [settings.links.linkedin, settings.links.youtube, settings.links.github, settings.links.website].filter(Boolean);

  const jsonLd = [
    {
      "@context": "https://schema.org",
      "@type": "Organization",
      name: dict.meta.siteName,
      url: `${base}/${locale}`,
      logo: `${base}/icon.svg`,
      founder: { "@type": "Person", name: founder },
      ...(sameAs.length ? { sameAs } : {}),
    },
    {
      "@context": "https://schema.org",
      "@type": "WebSite",
      name: dict.meta.siteName,
      url: `${base}/${locale}`,
      inLanguage: locale,
      potentialAction: {
        "@type": "SearchAction",
        target: { "@type": "EntryPoint", urlTemplate: `${base}/${locale}/addins?q={search_term_string}` },
        "query-input": "required name=search_term_string",
      },
    },
  ];

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
      <Hero locale={locale} dict={dict} settings={settings} />
      {/* Real numbers only: the strip is hidden until at least one add-in is published (no zero-stats on an empty site). */}
      {stats.published > 0 ? (
        <StatsStrip
          locale={locale}
          dict={dict}
          stats={{ published: stats.published, categories: stats.categories, revitYears: years, buildingSince: settings.about.buildingSince }}
        />
      ) : null}
      <FeaturedGrid locale={locale} dict={dict} addins={featuredList} />
      <Categories locale={locale} dict={dict} categories={categories.slice(0, 4)} />
      <HowItWorks dict={dict} />
      <FounderBand locale={locale} dict={dict} settings={settings} />
      <CtaBand locale={locale} dict={dict} />
    </>
  );
}
