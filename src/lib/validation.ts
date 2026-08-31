import { z } from "zod";

export const emailSchema = z.string().trim().email().max(320);

/** Optional absolute http(s) URL — blocks `javascript:` and other schemes from ever being stored/rendered. */
const httpUrl = z
  .string()
  .trim()
  .max(2000)
  .refine((v) => v === "" || /^https?:\/\/[^\s]+$/i.test(v), { message: "url" })
  .optional()
  .or(z.literal(""));
/** Same, but also accepts a site-relative `/path` (local brand assets). */
const httpOrLocalUrl = z
  .string()
  .trim()
  .max(2000)
  .refine((v) => v === "" || /^https?:\/\/[^\s]+$/i.test(v) || /^\/[^/\s][^\s]*$/.test(v), { message: "url" })
  .optional()
  .or(z.literal(""));
export const passwordSchema = z.string().min(8).max(200);

export const registerSchema = z.object({
  name: z.string().trim().min(2).max(120),
  email: emailSchema,
  password: passwordSchema,
  company: z.string().trim().max(160).optional().or(z.literal("")),
  discipline: z.string().trim().max(160).optional().or(z.literal("")),
  accept: z.literal("on"),
  returnTo: z.string().max(500).optional(),
});

export const loginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1).max(200),
  returnTo: z.string().max(500).optional(),
});

export const contactSchema = z.object({
  name: z.string().trim().min(2).max(120),
  email: emailSchema,
  subject: z.string().trim().max(200).optional().or(z.literal("")),
  message: z.string().trim().min(10).max(4000),
  addinSlug: z.string().trim().max(120).optional().or(z.literal("")),
  website: z.string().max(0).optional(), // honeypot
});

export const profileSchema = z.object({
  name: z.string().trim().min(2).max(120),
  company: z.string().trim().max(160).optional().or(z.literal("")),
  discipline: z.string().trim().max(160).optional().or(z.literal("")),
});

export const changePasswordSchema = z.object({
  current: z.string().min(1).max(200),
  next: passwordSchema,
});

const lines = z.string().max(20000).optional().or(z.literal(""));
const slugRe = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export const productSchema = z.object({
  slug: z.string().trim().regex(slugRe, "slug").max(80),
  categorySlug: z.string().trim().min(1).max(80),
  featured: z.boolean().default(false),
  sortOrder: z.coerce.number().int().min(-1000).max(1000).default(0),
  nameEn: z.string().trim().min(2).max(140),
  nameAr: z.string().trim().max(140).default(""),
  summaryEn: z.string().trim().max(300).default(""),
  summaryAr: z.string().trim().max(300).default(""),
  descriptionEn: z.string().max(20000).default(""),
  descriptionAr: z.string().max(20000).default(""),
  featuresEn: lines,
  featuresAr: lines,
  workflowEn: lines,
  workflowAr: lines,
  compatibility: lines,
  limitationsEn: z.string().max(5000).default(""),
  limitationsAr: z.string().max(5000).default(""),
  faqsEn: lines,
  faqsAr: lines,
  version: z.string().trim().max(40).default("1.0.0"),
  releaseStatus: z.enum(["stable", "beta", "coming_soon"]).default("stable"),
  priceLabelEn: z.string().trim().max(120).default(""),
  priceLabelAr: z.string().trim().max(120).default(""),
  externalUrl: httpUrl,
  lsVariantId: z.string().trim().max(60).optional().or(z.literal("")),
  coverImage: httpOrLocalUrl,
  coverAlt: z.string().trim().max(200).optional().or(z.literal("")),
  gallery: z.string().max(20000).optional().or(z.literal("")), // one URL per line, optional "| alt"
  videoUrl: httpUrl,
  docsUrl: httpUrl,
  seoTitleEn: z.string().trim().max(160).optional().or(z.literal("")),
  seoTitleAr: z.string().trim().max(160).optional().or(z.literal("")),
  seoDescEn: z.string().trim().max(320).optional().or(z.literal("")),
  seoDescAr: z.string().trim().max(320).optional().or(z.literal("")),
});
export type ProductInput = z.infer<typeof productSchema>;

/** Fields that must be present before a product can be published (FR-013/014/070/096). */
export function publishBlockers(p: ProductInput): string[] {
  const missing: string[] = [];
  if (!p.nameAr) missing.push("nameAr");
  if (!p.summaryEn) missing.push("summaryEn");
  if (!p.summaryAr) missing.push("summaryAr");
  if (!p.descriptionEn.trim()) missing.push("descriptionEn");
  if (!p.descriptionAr.trim()) missing.push("descriptionAr");
  if (!(p.featuresEn || "").trim()) missing.push("featuresEn");
  if (!(p.workflowEn || "").trim()) missing.push("workflowEn");
  if (!(p.compatibility || "").trim()) missing.push("compatibility");
  if (!p.priceLabelEn) missing.push("priceLabelEn");
  if (!p.externalUrl || !/^https:\/\//i.test(p.externalUrl)) missing.push("externalUrl");
  return missing;
}

export function fieldErrors(err: z.ZodError): Record<string, string> {
  const out: Record<string, string> = {};
  for (const issue of err.issues) {
    const k = String(issue.path[0] ?? "form");
    if (!out[k]) out[k] = issue.message || "invalid";
  }
  return out;
}
