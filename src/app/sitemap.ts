import type { MetadataRoute } from "next";
import { locales } from "@/i18n/config";
import { getPublishedSlugs } from "@/lib/data/addins";
import { siteUrl } from "@/lib/utils";

const STATIC: { path: string; priority: number; changeFrequency: "daily" | "weekly" | "monthly" | "yearly" }[] = [
  { path: "", priority: 1, changeFrequency: "weekly" },
  { path: "/addins", priority: 0.9, changeFrequency: "daily" },
  { path: "/about", priority: 0.6, changeFrequency: "monthly" },
  { path: "/contact", priority: 0.5, changeFrequency: "yearly" },
  { path: "/privacy", priority: 0.3, changeFrequency: "yearly" },
  { path: "/terms", priority: 0.3, changeFrequency: "yearly" },
];

// Rendered on demand so newly published add-ins appear without a redeploy.
export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = siteUrl();
  const now = new Date();
  const alternates = (path: string) => ({
    languages: Object.fromEntries(locales.map((l) => [l, `${base}/${l}${path}`])),
  });

  const entries: MetadataRoute.Sitemap = [];
  for (const s of STATIC) {
    for (const l of locales) {
      entries.push({ url: `${base}/${l}${s.path}`, lastModified: now, changeFrequency: s.changeFrequency, priority: s.priority, alternates: alternates(s.path) });
    }
  }

  let slugs: { slug: string; updatedAt: Date }[] = [];
  try {
    slugs = await getPublishedSlugs();
  } catch {
    slugs = [];
  }
  for (const { slug, updatedAt } of slugs) {
    const path = `/addins/${slug}`;
    for (const l of locales) {
      entries.push({ url: `${base}/${l}${path}`, lastModified: updatedAt, changeFrequency: "weekly", priority: 0.8, alternates: alternates(path) });
    }
  }
  return entries;
}
