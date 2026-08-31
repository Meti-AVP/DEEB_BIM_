import "server-only";
import { cache } from "react";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { settings } from "@/db/schema";

export type SiteSettings = {
  brand: {
    taglineEn: string;
    taglineAr: string;
    heroTitleEn: string;
    heroTitleAr: string;
    heroDescEn: string;
    heroDescAr: string;
    logoUrl: string | null;
  };
  about: {
    founderName: string;
    founderNameAr: string;
    founderTitleEn: string;
    founderTitleAr: string;
    bioEn: string;
    bioAr: string;
    storyEn: string;
    storyAr: string;
    focusEn: string[];
    focusAr: string[];
    photoUrl: string | null;
    buildingSince: string;
  };
  links: {
    linkedin: string;
    youtube: string;
    github: string;
    email: string;
    whatsapp: string;
    website: string;
  };
  commerce: {
    marketplaceName: string;
    marketplaceUrl: string;
    requireSignInBeforePurchase: boolean;
    attributionWindowDays: number;
    passEmailToStore: boolean;
  };
  legal: {
    privacyEn: string;
    privacyAr: string;
    termsEn: string;
    termsAr: string;
    updatedAt: string;
  };
};

export const DEFAULT_SETTINGS: SiteSettings = {
  brand: {
    taglineEn: "BIM Solutions & Add-Ins",
    taglineAr: "حلول BIM وإضافات Revit",
    heroTitleEn: "",
    heroTitleAr: "",
    heroDescEn: "",
    heroDescAr: "",
    logoUrl: null,
  },
  about: {
    founderName: "Ali Eldeeb",
    founderNameAr: "علي الديب",
    founderTitleEn: "MEP Engineer · Revit & Dynamo Add-In Developer",
    founderTitleAr: "مهندس MEP · مطوّر إضافات Revit وDynamo",
    bioEn:
      "I'm an MEP engineer who builds the tools I wished I had on real projects. Every DEEB BIM add-in starts as a repetitive task on a live model and ends as a documented, versioned tool you can rely on.",
    bioAr:
      "أنا مهندس MEP أبني الأدوات التي تمنّيت وجودها في المشاريع الحقيقية. كل إضافة في DEEB BIM تبدأ كمهمة متكررة على نموذج حقيقي وتنتهي كأداة موثّقة ولها إصدارات يمكنك الاعتماد عليها.",
    storyEn:
      "DEEB BIM started with a handful of Dynamo scripts shared between colleagues. As the scripts matured into proper Revit extensions, it became clear that engineers needed one credible home: clear explanations, compatibility, workflows and a straightforward route to a license. This site is that home.",
    storyAr:
      "بدأ DEEB BIM بمجموعة صغيرة من سكربتات Dynamo متبادلة بين الزملاء. مع تطوّر السكربتات إلى إضافات Revit حقيقية، اتضح أن المهندسين يحتاجون مكانًا واحدًا موثوقًا: شرح واضح، توافق، سير عمل، وطريق مباشر للترخيص. هذا الموقع هو ذلك المكان.",
    focusEn: ["HVAC & ventilation calculations", "BIM ↔ HAP data exchange", "Model QA & AI-assisted checks", "Revit documentation automation"],
    focusAr: ["حسابات HVAC والتهوية", "تبادل البيانات بين BIM وHAP", "فحص جودة النموذج بمساعدة الذكاء الاصطناعي", "أتمتة توثيق Revit"],
    photoUrl: null,
    buildingSince: "2021",
  },
  links: { linkedin: "", youtube: "", github: "", email: "", whatsapp: "", website: "" },
  commerce: {
    marketplaceName: "Lemon Squeezy",
    marketplaceUrl: "https://lemonsqueezy.com",
    requireSignInBeforePurchase: true,
    attributionWindowDays: 30,
    passEmailToStore: false,
  },
  legal: { privacyEn: "", privacyAr: "", termsEn: "", termsAr: "", updatedAt: "2026-08-27" },
};

function deepMerge<T>(base: T, patch: unknown): T {
  if (!patch || typeof patch !== "object" || Array.isArray(patch)) return base;
  const out: Record<string, unknown> = { ...(base as Record<string, unknown>) };
  for (const [k, v] of Object.entries(patch as Record<string, unknown>)) {
    const b = (base as Record<string, unknown>)[k];
    out[k] = b && typeof b === "object" && !Array.isArray(b) && v && typeof v === "object" && !Array.isArray(v) ? deepMerge(b, v) : v ?? b;
  }
  return out as T;
}

export const getSiteSettings = cache(async (): Promise<SiteSettings> => {
  try {
    const rows = await db.select().from(settings).where(eq(settings.key, "site")).limit(1);
    return deepMerge(DEFAULT_SETTINGS, rows[0]?.value);
  } catch {
    return DEFAULT_SETTINGS;
  }
});

export async function saveSiteSettings(patch: Partial<SiteSettings>): Promise<SiteSettings> {
  const current = await getSiteSettings();
  const next = deepMerge(current, patch);
  await db
    .insert(settings)
    .values({ key: "site", value: next, updatedAt: new Date() })
    .onConflictDoUpdate({ target: settings.key, set: { value: next, updatedAt: new Date() } });
  return next;
}
