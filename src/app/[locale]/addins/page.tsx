import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { z } from "zod";
import { isLocale, withLocale, fmtNumber, type Locale } from "@/i18n/config";
import { getDictionary, tpl } from "@/i18n";
import { getCategories, listPublishedAddins } from "@/lib/data/addins";
import { Reveal } from "@/components/motion/Reveal";
import { AddinCard } from "@/components/site/catalog/AddinCard";
import { CategoryChips } from "@/components/site/catalog/CategoryChips";
import { EmptyState } from "@/components/site/catalog/EmptyState";
import { SearchBox } from "@/components/site/catalog/SearchBox";
import { SortSelect } from "@/components/site/catalog/SortSelect";
import { Icon } from "@/components/site/Icons";

type Props = {
  params: Promise<{ locale: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

const querySchema = z.object({
  q: z.string().trim().max(80).optional().default(""),
  category: z
    .string()
    .trim()
    .regex(/^[a-z0-9-]{0,60}$/)
    .optional()
    .default(""),
  sort: z.enum(["featured", "newest", "name"]).optional().default("featured"),
});

function first(v: string | string[] | undefined): string | undefined {
  return Array.isArray(v) ? v[0] : v;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  const l: Locale = isLocale(locale) ? locale : "en";
  const dict = await getDictionary(l);
  return {
    title: dict.catalog.title,
    description: `${dict.catalog.title} — ${dict.meta.defaultDescription}`,
    alternates: { canonical: `/${l}/addins`, languages: { en: "/en/addins", ar: "/ar/addins", "x-default": "/en/addins" } },
  };
}

export default async function CatalogPage({ params, searchParams }: Props) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const raw = await searchParams;
  const parsed = querySchema.safeParse({ q: first(raw.q), category: first(raw.category), sort: first(raw.sort) });
  const query = parsed.success ? parsed.data : { q: "", category: "", sort: "featured" as const };

  const [dict, categories, addins] = await Promise.all([
    getDictionary(locale),
    getCategories(),
    listPublishedAddins(locale, { q: query.q || undefined, category: query.category || undefined, sort: query.sort }),
  ]);

  const activeCat = categories.find((c) => c.slug === query.category);
  const activeCatName = activeCat ? (locale === "ar" && activeCat.nameAr ? activeCat.nameAr : activeCat.nameEn) : "";
  const count = addins.length;
  const countLabel = count === 1 ? dict.catalog.resultsOne : tpl(dict.catalog.results, { count: fmtNumber(locale, count) });
  const hasFilters = !!(query.q || query.category);

  return (
    <>
      <section className="pt-10 sm:pt-16" aria-labelledby="catalog-title">
        <div className="container-x">
          <Reveal className="max-w-2xl">
            <p className="eyebrow">{dict.catalog.eyebrow}</p>
            <h1 id="catalog-title" className="h-display mt-4 text-[clamp(34px,5.5vw,60px)]">
              <span className="gradient-text">{dict.catalog.title}</span>
            </h1>
            <p className="lead mt-4">{dict.catalog.sub}</p>
          </Reveal>

          <div className="card card-solid mt-10 p-3 sm:p-4" role="search" aria-label={dict.catalog.filtersAria}>
            <div className="flex flex-col gap-3 md:flex-row md:items-center">
              <Suspense fallback={<div className="skeleton h-12 w-full" />}>
                <SearchBox initial={query.q} />
              </Suspense>
              <Suspense fallback={<div className="skeleton h-11 w-40" />}>
                <SortSelect value={query.sort} />
              </Suspense>
            </div>
            <div className="mt-3">
              <CategoryChips locale={locale} dict={dict} categories={categories} active={query.category || undefined} q={query.q} sort={query.sort} />
            </div>
          </div>

          <div className="mt-8 flex flex-wrap items-center justify-between gap-3 text-[14px] text-fg-2" aria-live="polite">
            <p>
              <span className="font-semibold text-fg tnum">{countLabel}</span>
              {query.q ? <span className="ms-1.5">{tpl(dict.catalog.resultsFor, { q: query.q })}</span> : null}
              {activeCatName ? <span className="ms-1.5">{tpl(dict.catalog.inCategory, { category: activeCatName })}</span> : null}
            </p>
            {hasFilters ? (
              <Link href={withLocale(locale, "/addins")} className="inline-flex items-center gap-1.5 text-[13px] font-medium text-brand-300 hover:underline">
                <Icon name="close" size={14} />
                {dict.catalog.clear}
              </Link>
            ) : null}
          </div>
        </div>
      </section>

      <section className="section pt-6 sm:pt-8">
        <div className="container-x">
          {count ? (
            <Reveal stagger key={`${query.q}|${query.category}|${query.sort}`} className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3 lg:gap-6">
              {addins.map((a, i) => (
                <AddinCard key={a.id} addin={a} locale={locale} dict={dict} priority={i < 3} />
              ))}
            </Reveal>
          ) : (
            <EmptyState locale={locale} dict={dict} />
          )}
        </div>
      </section>
    </>
  );
}
