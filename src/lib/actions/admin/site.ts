"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { audit } from "@/lib/audit";
import { saveSiteSettings, type SiteSettings } from "@/lib/settings";
import { fieldErrors } from "@/lib/validation";
import { linesToArray } from "@/lib/utils";
import { bool, fail, guard, isAuthError, str, succeed, type ActionState } from "./shared";

const short = z.string().trim().max(200).default("");
const medium = z.string().trim().max(600).default("");
const long = z.string().max(50000).default("");
const urlOrEmpty = z
  .string()
  .trim()
  .max(2000)
  .refine((v) => v === "" || /^https?:\/\//i.test(v), "url")
  .default("");

const siteSchema = z.object({
  taglineEn: short,
  taglineAr: short,
  heroTitleEn: short,
  heroTitleAr: short,
  heroDescEn: medium,
  heroDescAr: medium,
  logoUrl: urlOrEmpty,
  founderName: short,
  founderNameAr: short,
  founderTitleEn: short,
  founderTitleAr: short,
  bioEn: z.string().max(4000).default(""),
  bioAr: z.string().max(4000).default(""),
  storyEn: z.string().max(20000).default(""),
  storyAr: z.string().max(20000).default(""),
  focusEn: z.string().max(4000).default(""),
  focusAr: z.string().max(4000).default(""),
  photoUrl: urlOrEmpty,
  buildingSince: z.string().trim().max(4).regex(/^(\d{4})?$/, "year").default(""),
  linkedin: urlOrEmpty,
  youtube: urlOrEmpty,
  github: urlOrEmpty,
  website: urlOrEmpty,
  email: z.string().trim().max(320).refine((v) => v === "" || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v), "email").default(""),
  whatsapp: z.string().trim().max(20).regex(/^\d*$/, "digits").default(""),
  marketplaceName: short,
  marketplaceUrl: urlOrEmpty,
  requireSignInBeforePurchase: z.boolean(),
  attributionWindowDays: z.coerce.number().int().min(7).max(120),
  passEmailToStore: z.boolean(),
  privacyEn: long,
  privacyAr: long,
  termsEn: long,
  termsAr: long,
  legalUpdatedAt: z.string().trim().regex(/^\d{4}-\d{2}-\d{2}$/, "date"),
});

export async function saveSiteAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  let admin;
  try {
    admin = await guard();
  } catch (e) {
    return fail(isAuthError(e) ? "forbidden" : "error");
  }
  const raw: Record<string, unknown> = {};
  for (const key of Object.keys(siteSchema.shape)) raw[key] = str(fd, key);
  raw.requireSignInBeforePurchase = bool(fd, "requireSignInBeforePurchase");
  raw.passEmailToStore = bool(fd, "passEmailToStore");
  const parsed = siteSchema.safeParse(raw);
  if (!parsed.success) return fail("validation", fieldErrors(parsed.error));
  const s = parsed.data;
  const patch: Partial<SiteSettings> = {
    brand: {
      taglineEn: s.taglineEn,
      taglineAr: s.taglineAr,
      heroTitleEn: s.heroTitleEn,
      heroTitleAr: s.heroTitleAr,
      heroDescEn: s.heroDescEn,
      heroDescAr: s.heroDescAr,
      logoUrl: s.logoUrl || null,
    },
    about: {
      founderName: s.founderName,
      founderNameAr: s.founderNameAr,
      founderTitleEn: s.founderTitleEn,
      founderTitleAr: s.founderTitleAr,
      bioEn: s.bioEn,
      bioAr: s.bioAr,
      storyEn: s.storyEn,
      storyAr: s.storyAr,
      focusEn: linesToArray(s.focusEn),
      focusAr: linesToArray(s.focusAr),
      photoUrl: s.photoUrl || null,
      buildingSince: s.buildingSince,
    },
    links: { linkedin: s.linkedin, youtube: s.youtube, github: s.github, email: s.email, whatsapp: s.whatsapp, website: s.website },
    commerce: {
      marketplaceName: s.marketplaceName,
      marketplaceUrl: s.marketplaceUrl,
      requireSignInBeforePurchase: s.requireSignInBeforePurchase,
      attributionWindowDays: s.attributionWindowDays,
      passEmailToStore: s.passEmailToStore,
    },
    legal: { privacyEn: s.privacyEn, privacyAr: s.privacyAr, termsEn: s.termsEn, termsAr: s.termsAr, updatedAt: s.legalUpdatedAt },
  };
  await saveSiteSettings(patch);
  await audit({ actorId: admin.id, actorEmail: admin.email, action: "settings.site", meta: { sections: Object.keys(patch) } });
  revalidatePath("/", "layout");
  return succeed("siteSaved");
}
