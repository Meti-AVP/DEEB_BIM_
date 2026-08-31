import "server-only";
import { cache } from "react";
import { and, asc, desc, eq, ilike, inArray, ne, or, sql } from "drizzle-orm";
import { db } from "@/db";
import { addins, categories, type Addin, type Category } from "@/db/schema";
import type { Locale } from "@/i18n/config";

/** Locale-resolved view of an add-in for public rendering. */
export type AddinView = {
  id: string;
  slug: string;
  status: Addin["status"];
  featured: boolean;
  categorySlug: string;
  categoryName: string;
  name: string;
  summary: string;
  description: string;
  features: string[];
  workflow: string[];
  compatibility: string[];
  limitations: string;
  faqs: { q: string; a: string }[];
  version: string;
  releaseStatus: Addin["releaseStatus"];
  priceLabel: string;
  hasStoreUrl: boolean;
  coverImage: string | null;
  coverAlt: string;
  gallery: { url: string; alt?: string }[];
  videoUrl: string | null;
  docsUrl: string | null;
  seoTitle: string;
  seoDescription: string;
  updatedAt: Date;
  publishedAt: Date | null;
};

const pick = (locale: Locale, en: string, ar: string) => (locale === "ar" && ar ? ar : en);

export function toView(a: Addin, locale: Locale, cats: Pick<Category, "slug" | "nameEn" | "nameAr">[]): AddinView {
  const cat = cats.find((c) => c.slug === a.categorySlug);
  const name = pick(locale, a.nameEn, a.nameAr);
  const summary = pick(locale, a.summaryEn, a.summaryAr);
  return {
    id: a.id,
    slug: a.slug,
    status: a.status,
    featured: a.featured,
    categorySlug: a.categorySlug,
    categoryName: cat ? pick(locale, cat.nameEn, cat.nameAr) : a.categorySlug,
    name,
    summary,
    description: pick(locale, a.descriptionEn, a.descriptionAr),
    features: locale === "ar" && a.featuresAr.length ? a.featuresAr : a.featuresEn,
    workflow: locale === "ar" && a.workflowAr.length ? a.workflowAr : a.workflowEn,
    compatibility: a.compatibility,
    limitations: pick(locale, a.limitationsEn, a.limitationsAr),
    faqs: locale === "ar" && a.faqsAr.length ? a.faqsAr : a.faqsEn,
    version: a.version,
    releaseStatus: a.releaseStatus,
    priceLabel: pick(locale, a.priceLabelEn, a.priceLabelAr),
    hasStoreUrl: !!a.externalUrl && /^https:\/\//i.test(a.externalUrl),
    coverImage: a.coverImage,
    coverAlt: a.coverAlt || name,
    gallery: a.gallery,
    videoUrl: a.videoUrl,
    docsUrl: a.docsUrl,
    seoTitle: pick(locale, a.seoTitleEn || "", a.seoTitleAr || "") || name,
    seoDescription: pick(locale, a.seoDescEn || "", a.seoDescAr || "") || summary,
    updatedAt: a.updatedAt,
    publishedAt: a.publishedAt,
  };
}

export const getCategories = cache(async (): Promise<Category[]> => {
  return db.select().from(categories).orderBy(asc(categories.sortOrder), asc(categories.nameEn));
});

export type CatalogQuery = { q?: string; category?: string; sort?: "featured" | "newest" | "name" };

export const listPublishedAddins = cache(async (locale: Locale, query: CatalogQuery = {}): Promise<AddinView[]> => {
  const cats = await getCategories();
  const conds = [eq(addins.status, "published")];
  if (query.category) conds.push(eq(addins.categorySlug, query.category));
  if (query.q && query.q.trim()) {
    const q = query.q.trim();
    const like = `%${q}%`;
    // category match by localized name (not only the slug) — "Quality Control" / "تكامل" must find the category
    const qLower = q.toLowerCase();
    const matchedCats = cats.filter((c) => c.slug.includes(qLower) || c.nameEn.toLowerCase().includes(qLower) || c.nameAr.includes(q)).map((c) => c.slug);
    conds.push(
      or(
        ilike(addins.nameEn, like),
        ilike(addins.nameAr, like),
        ilike(addins.summaryEn, like),
        ilike(addins.summaryAr, like),
        ilike(addins.descriptionEn, like),
        ilike(addins.descriptionAr, like),
        ...(matchedCats.length ? [inArray(addins.categorySlug, matchedCats)] : []),
        sql`${addins.workflowEn}::text ILIKE ${like}`,
        sql`${addins.workflowAr}::text ILIKE ${like}`,
        sql`${addins.featuresEn}::text ILIKE ${like}`,
        sql`${addins.featuresAr}::text ILIKE ${like}`,
      )!,
    );
  }
  const order =
    query.sort === "newest"
      ? [desc(addins.publishedAt), asc(addins.sortOrder)]
      : query.sort === "name"
        ? [asc(addins.nameEn)]
        : [desc(addins.featured), asc(addins.sortOrder), desc(addins.publishedAt)];
  const rows = await db
    .select()
    .from(addins)
    .where(and(...conds))
    .orderBy(...order);
  return rows.map((a) => toView(a, locale, cats));
});

export const getFeaturedAddins = cache(async (locale: Locale, limit = 4): Promise<AddinView[]> => {
  const cats = await getCategories();
  const rows = await db
    .select()
    .from(addins)
    .where(and(eq(addins.status, "published"), eq(addins.featured, true)))
    .orderBy(asc(addins.sortOrder), desc(addins.publishedAt))
    .limit(limit);
  return rows.map((a) => toView(a, locale, cats));
});

export const getPublishedAddinBySlug = cache(async (locale: Locale, slug: string): Promise<AddinView | null> => {
  const cats = await getCategories();
  const rows = await db
    .select()
    .from(addins)
    .where(and(eq(addins.slug, slug), eq(addins.status, "published")))
    .limit(1);
  return rows[0] ? toView(rows[0], locale, cats) : null;
});

export const getRelatedAddins = cache(async (locale: Locale, current: AddinView, limit = 3): Promise<AddinView[]> => {
  const cats = await getCategories();
  const same = await db
    .select()
    .from(addins)
    .where(and(eq(addins.status, "published"), eq(addins.categorySlug, current.categorySlug), ne(addins.id, current.id)))
    .orderBy(asc(addins.sortOrder))
    .limit(limit);
  let rows = same;
  if (rows.length < limit) {
    const others = await db
      .select()
      .from(addins)
      .where(and(eq(addins.status, "published"), ne(addins.categorySlug, current.categorySlug), ne(addins.id, current.id)))
      .orderBy(desc(addins.featured), asc(addins.sortOrder))
      .limit(limit - rows.length);
    rows = [...rows, ...others];
  }
  return rows.map((a) => toView(a, locale, cats));
});

/** Raw row for the tracked redirect (needs the real external URL). */
export const getPublishedAddinRaw = cache(async (slug: string): Promise<Addin | null> => {
  const rows = await db
    .select()
    .from(addins)
    .where(and(eq(addins.slug, slug), eq(addins.status, "published")))
    .limit(1);
  return rows[0] ?? null;
});

export const getPublishedSlugs = cache(async (): Promise<{ slug: string; updatedAt: Date }[]> => {
  return db.select({ slug: addins.slug, updatedAt: addins.updatedAt }).from(addins).where(eq(addins.status, "published"));
});

export const getCatalogStats = cache(async () => {
  const [row] = await db
    .select({
      published: sql<number>`count(*) filter (where ${addins.status} = 'published')`.mapWith(Number),
      categories: sql<number>`count(distinct ${addins.categorySlug}) filter (where ${addins.status} = 'published')`.mapWith(Number),
    })
    .from(addins);
  return { published: row?.published ?? 0, categories: row?.categories ?? 0 };
});

/* ───────── admin ───────── */
export async function listAllAddins(): Promise<Addin[]> {
  return db.select().from(addins).orderBy(asc(addins.sortOrder), desc(addins.updatedAt));
}
export async function getAddinById(id: string): Promise<Addin | null> {
  const rows = await db.select().from(addins).where(eq(addins.id, id)).limit(1);
  return rows[0] ?? null;
}
export async function getAddinBySlugAny(slug: string): Promise<Addin | null> {
  const rows = await db.select().from(addins).where(eq(addins.slug, slug)).limit(1);
  return rows[0] ?? null;
}
