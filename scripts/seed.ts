import "dotenv/config";
import { eq } from "drizzle-orm";
import { randomBytes, scryptSync } from "node:crypto";
import * as schema from "../src/db/schema";
import { createDbClient } from "../src/db/client";

// Neon when DATABASE_URL is set; embedded PGlite (./.pglite) for local development otherwise.
const db = createDbClient();
// Default run = production-safe: PRD categories (real taxonomy) + the bootstrap admin only. No demo data.
// SEED_DEMO=1 additionally inserts the 4 sample add-ins (drafts); SEED_PUBLISH=1 publishes them (local previews only).
const DEMO = process.env.SEED_DEMO === "1";
const PUBLISH = DEMO && process.env.SEED_PUBLISH === "1";

function hashPassword(password: string) {
  const N = 16384, r = 16, p = 1;
  const salt = randomBytes(16);
  const key = scryptSync(password, salt, 64, { N, r, p, maxmem: 96 * 1024 * 1024 });
  return `scrypt$${N}$${r}$${p}$${salt.toString("base64url")}$${key.toString("base64url")}`;
}

const categories = [
  { slug: "bim-integration", nameEn: "BIM Integration", nameAr: "تكامل BIM", icon: "link", sortOrder: 1, descriptionEn: "Move data between Revit and engineering tools with auditable mappings.", descriptionAr: "نقل البيانات بين Revit وأدوات الهندسة مع تعيينات قابلة للتدقيق." },
  { slug: "hvac-engineering", nameEn: "HVAC Engineering", nameAr: "هندسة HVAC", icon: "fan", sortOrder: 2, descriptionEn: "Ventilation, exhaust and load calculations inside the model.", descriptionAr: "حسابات التهوية والعادم والأحمال داخل النموذج." },
  { slug: "ai-quality-control", nameEn: "AI & Quality Control", nameAr: "الذكاء الاصطناعي وضبط الجودة", icon: "sparkles", sortOrder: 3, descriptionEn: "Model checks and repeatable QA workflows.", descriptionAr: "فحوصات النموذج وسير عمل QA قابل للتكرار." },
  { slug: "revit-documentation", nameEn: "Revit Documentation", nameAr: "توثيق Revit", icon: "tag", sortOrder: 4, descriptionEn: "Tagging, annotation and sheet automation.", descriptionAr: "أتمتة التوسيم والتعليقات واللوحات." },
];

/** Sample catalog for local previews — inserted only with SEED_DEMO=1, never by default. */
const demoAddins: (typeof schema.addins.$inferInsert)[] = [
  {
    slug: "bim-to-hap-gateway",
    status: PUBLISH ? "published" : "draft",
    featured: true,
    sortOrder: 1,
    categorySlug: "bim-integration",
    nameEn: "BIM-to-HAP Gateway",
    nameAr: "بوابة BIM إلى HAP",
    summaryEn: "Controlled transfer of Revit room and ventilation data toward Carrier HAP with auditable mappings and project overrides.",
    summaryAr: "نقل مضبوط لبيانات الغرف والتهوية من Revit إلى Carrier HAP مع تعيينات قابلة للتدقيق وتجاوزات خاصة بالمشروع.",
    descriptionEn:
      "## The problem\nRe-typing room areas, occupancies and ventilation rates from Revit into HAP is slow and error-prone.\n\n## The solution\nBIM-to-HAP Gateway reads spaces and MEP parameters from the model, applies a project-specific mapping table, and produces HAP-ready input with a full audit trail of every value and override.\n\n## Intended user\nMEP / HVAC engineers running load calculations on Revit projects.\n\n## Boundaries\nThe add-in prepares and validates data; it does not replace HAP or perform load calculations itself.",
    descriptionAr:
      "## المشكلة\nإعادة كتابة مساحات الغرف والإشغال ومعدلات التهوية من Revit إلى HAP بطيئة وعرضة للخطأ.\n\n## الحل\nتقرأ بوابة BIM-to-HAP الفراغات ومعاملات MEP من النموذج، وتطبّق جدول تعيين خاص بالمشروع، وتُنتج مدخلات جاهزة لـ HAP مع سجل تدقيق كامل لكل قيمة وتجاوز.\n\n## المستخدم المستهدف\nمهندسو MEP / HVAC الذين يجرون حسابات الأحمال على مشاريع Revit.\n\n## الحدود\nالإضافة تجهّز البيانات وتتحقق منها؛ لا تحل محل HAP ولا تُجري حسابات الأحمال بنفسها.",
    featuresEn: ["Reads Revit spaces, areas and occupancy parameters", "Project mapping table with per-space overrides", "Validation report before export", "Audit trail for every exported value", "Re-run safely when the model changes"],
    featuresAr: ["قراءة فراغات Revit والمساحات ومعاملات الإشغال", "جدول تعيين للمشروع مع تجاوزات لكل فراغ", "تقرير تحقق قبل التصدير", "سجل تدقيق لكل قيمة مُصدَّرة", "إعادة التشغيل بأمان عند تغيّر النموذج"],
    workflowEn: ["Open the Revit project and launch the Gateway", "Select levels/spaces to include", "Review the mapping table and apply overrides", "Run validation and fix flagged items", "Export the HAP-ready package"],
    workflowAr: ["افتح مشروع Revit وشغّل البوابة", "اختر المناسيب/الفراغات المطلوبة", "راجع جدول التعيين وطبّق التجاوزات", "شغّل التحقق وعالج العناصر المعلَّمة", "صدّر الحزمة الجاهزة لـ HAP"],
    compatibility: ["Revit 2024", "Carrier HAP 5.2 workflow", "Windows 10/11 (64-bit)"],
    limitationsEn: "Support covers installation, mapping setup and export issues. HAP licensing and calculation results are outside the add-in's scope.",
    limitationsAr: "يشمل الدعم التثبيت وإعداد التعيين ومشاكل التصدير. ترخيص HAP ونتائج الحساب خارج نطاق الإضافة.",
    faqsEn: [{ q: "Does it need HAP installed?", a: "No. It produces a HAP-ready package you import into HAP." }],
    faqsAr: [{ q: "هل يحتاج تثبيت HAP؟", a: "لا. تُنتج الإضافة حزمة جاهزة تستوردها في HAP." }],
    version: "2.1.0",
    releaseStatus: "stable",
    priceLabelEn: "Annual license · see store for pricing",
    priceLabelAr: "ترخيص سنوي · السعر على المتجر",
    externalUrl: null,
    coverImage: "/brand/hero-cover.webp",
    coverAlt: "Isometric wireframe building with analytics panels",
    publishedAt: PUBLISH ? new Date() : null,
  },
  {
    slug: "hvac-calc",
    status: PUBLISH ? "published" : "draft",
    featured: true,
    sortOrder: 2,
    categorySlug: "hvac-engineering",
    nameEn: "HVAC Calc",
    nameAr: "حاسبة HVAC",
    summaryEn: "Ventilation and exhaust calculation tools with structured room mapping and transparent, reviewable outputs.",
    summaryAr: "أدوات حساب التهوية والعادم مع تعيين منظّم للغرف ومخرجات شفافة قابلة للمراجعة.",
    descriptionEn:
      "## The problem\nVentilation and exhaust calculations live in spreadsheets disconnected from the model.\n\n## The solution\nHVAC Calc runs the calculations directly on Revit spaces, writes results back to parameters and produces a reviewable report.\n\n## Intended user\nMEP engineers and BIM coordinators.\n\n## Boundaries\nStandards and rates are configurable; engineering judgement remains with the user.",
    descriptionAr:
      "## المشكلة\nحسابات التهوية والعادم تعيش في جداول منفصلة عن النموذج.\n\n## الحل\nتُجري HVAC Calc الحسابات مباشرة على فراغات Revit، وتكتب النتائج في المعاملات، وتُنتج تقريرًا قابلًا للمراجعة.\n\n## المستخدم المستهدف\nمهندسو MEP ومنسقو BIM.\n\n## الحدود\nالمعايير والمعدلات قابلة للضبط؛ الحكم الهندسي يبقى للمستخدم.",
    featuresEn: ["Air-change and per-person ventilation methods", "Exhaust calculations for wet areas", "Writes results to shared parameters", "Exportable calculation report"],
    featuresAr: ["طرق التهوية بتغيّر الهواء ولكل شخص", "حسابات العادم للمناطق الرطبة", "كتابة النتائج في المعاملات المشتركة", "تقرير حساب قابل للتصدير"],
    workflowEn: ["Map room types to ventilation rules", "Run the calculation on selected spaces", "Review flagged results", "Write back and export the report"],
    workflowAr: ["اربط أنواع الغرف بقواعد التهوية", "شغّل الحساب على الفراغات المختارة", "راجع النتائج المعلَّمة", "اكتب النتائج وصدّر التقرير"],
    compatibility: ["Revit 2024", "Windows 10/11 (64-bit)", "MEP workflows"],
    limitationsEn: "Support covers setup and calculation configuration. Code compliance sign-off remains the engineer's responsibility.",
    limitationsAr: "يشمل الدعم الإعداد وضبط الحساب. الاعتماد على الكود يبقى مسؤولية المهندس.",
    faqsEn: [],
    faqsAr: [],
    version: "1.3.4",
    releaseStatus: "stable",
    priceLabelEn: "Annual license · see store for pricing",
    priceLabelAr: "ترخيص سنوي · السعر على المتجر",
    externalUrl: null,
    coverImage: "/brand/hero-cover.webp",
    coverAlt: "HVAC calculation dashboard concept",
    publishedAt: PUBLISH ? new Date() : null,
  },
  {
    slug: "zfp-ai-manager",
    status: PUBLISH ? "published" : "draft",
    featured: false,
    sortOrder: 3,
    categorySlug: "ai-quality-control",
    nameEn: "ZFP AI Manager",
    nameAr: "مدير ZFP بالذكاء الاصطناعي",
    summaryEn: "Local-first assistant for model-quality checks, correction feedback and repeatable project QA workflows.",
    summaryAr: "مساعد يعمل محليًا لفحوصات جودة النموذج، وملاحظات التصحيح، وسير عمل QA قابل للتكرار.",
    descriptionEn:
      "## The problem\nQA checks are manual, inconsistent between projects and hard to repeat.\n\n## The solution\nZFP AI Manager runs a configurable set of checks locally and explains each finding with a suggested correction.\n\n## Intended user\nBIM managers and coordinators.\n\n## Boundaries\nAll processing is local; no model data leaves the workstation.",
    descriptionAr:
      "## المشكلة\nفحوصات الجودة يدوية، غير متسقة بين المشاريع، ويصعب تكرارها.\n\n## الحل\nيشغّل ZFP AI Manager مجموعة فحوصات قابلة للضبط محليًا ويشرح كل ملاحظة مع اقتراح تصحيح.\n\n## المستخدم المستهدف\nمديرو ومنسقو BIM.\n\n## الحدود\nكل المعالجة محلية؛ لا تغادر بيانات النموذج جهاز العمل.",
    featuresEn: ["Configurable check library", "Plain-language findings with corrections", "Repeatable per-project QA profiles", "Local processing only"],
    featuresAr: ["مكتبة فحوصات قابلة للضبط", "ملاحظات بلغة واضحة مع تصحيحات", "ملفات QA قابلة للتكرار لكل مشروع", "معالجة محلية فقط"],
    workflowEn: ["Choose a QA profile", "Run checks on the open model", "Review findings and apply corrections", "Export the QA summary"],
    workflowAr: ["اختر ملف QA", "شغّل الفحوصات على النموذج المفتوح", "راجع الملاحظات وطبّق التصحيحات", "صدّر ملخص QA"],
    compatibility: ["Revit 2024 project QA", "Windows 10/11 (64-bit)", "Local workflow"],
    limitationsEn: "",
    limitationsAr: "",
    faqsEn: [],
    faqsAr: [],
    version: "0.9.0",
    releaseStatus: "beta",
    priceLabelEn: "Early access",
    priceLabelAr: "وصول مبكر",
    externalUrl: null,
    coverImage: "/brand/hero-cover.webp",
    coverAlt: "Model quality dashboard concept",
    publishedAt: PUBLISH ? new Date() : null,
  },
  {
    slug: "duct-annotation-pro",
    status: PUBLISH ? "published" : "draft",
    featured: false,
    sortOrder: 4,
    categorySlug: "revit-documentation",
    nameEn: "Duct Annotation Pro",
    nameAr: "Duct Annotation Pro",
    summaryEn: "Automated duct tagging and leader placement focused on readable engineering documentation.",
    summaryAr: "توسيم تلقائي للدكتات ووضع خطوط الإشارة بتركيز على توثيق هندسي مقروء.",
    descriptionEn:
      "## The problem\nTagging ducts view by view takes hours and the results are inconsistent.\n\n## The solution\nDuct Annotation Pro places tags and leaders using readable-documentation rules, in bulk, across selected views.\n\n## Intended user\nMEP drafters and engineers producing construction documents.\n\n## Boundaries\nTag families are yours; the add-in places and arranges them.",
    descriptionAr:
      "## المشكلة\nتوسيم الدكتات منظرًا بمنظر يستغرق ساعات والنتائج غير متسقة.\n\n## الحل\nيضع Duct Annotation Pro الوسوم وخطوط الإشارة وفق قواعد التوثيق المقروء، بالجملة، عبر المناظر المختارة.\n\n## المستخدم المستهدف\nرسّامو ومهندسو MEP الذين يُنتجون مستندات التنفيذ.\n\n## الحدود\nعائلات الوسوم ملكك؛ الإضافة تضعها وترتّبها.",
    featuresEn: ["Bulk tagging across views", "Collision-aware leader placement", "Rules for size, flow and system tags", "Undo-safe operations"],
    featuresAr: ["توسيم بالجملة عبر المناظر", "وضع خطوط إشارة مع تفادي التداخل", "قواعد لوسوم المقاس والتدفق والنظام", "عمليات آمنة للتراجع"],
    workflowEn: ["Select views and tag rules", "Preview placement", "Apply and review", "Adjust exceptions manually"],
    workflowAr: ["اختر المناظر وقواعد الوسوم", "عاين مواضع الوسوم", "طبّق وراجع", "عدّل الاستثناءات يدويًا"],
    compatibility: ["Revit 2024", "MEP views", "Windows 10/11 (64-bit)"],
    limitationsEn: "",
    limitationsAr: "",
    faqsEn: [],
    faqsAr: [],
    version: "1.0.2",
    releaseStatus: "stable",
    priceLabelEn: "Annual license · see store for pricing",
    priceLabelAr: "ترخيص سنوي · السعر على المتجر",
    externalUrl: null,
    coverImage: "/brand/hero-cover.webp",
    coverAlt: "Duct annotation concept",
    publishedAt: PUBLISH ? new Date() : null,
  },
];

async function main() {
  const summary: string[] = [];
  const mode = DEMO ? (PUBLISH ? "demo (published)" : "demo (drafts)") : "production (no demo data)";
  console.log(`DEEB BIM seed — mode: ${mode}; database: ${process.env.DATABASE_URL ? "Neon (DATABASE_URL)" : "embedded PGlite (./.pglite)"}`);

  console.log("Ensuring categories…");
  for (const c of categories) {
    await db.insert(schema.categories).values(c).onConflictDoUpdate({ target: schema.categories.slug, set: { nameEn: c.nameEn, nameAr: c.nameAr, icon: c.icon, sortOrder: c.sortOrder, descriptionEn: c.descriptionEn, descriptionAr: c.descriptionAr } });
  }
  summary.push(`categories: ${categories.length} ensured`);

  if (DEMO) {
    console.log("Inserting demo add-ins (only if absent)…");
    let inserted = 0;
    for (const a of demoAddins) {
      const res = await db.insert(schema.addins).values(a).onConflictDoNothing({ target: schema.addins.slug }).returning({ id: schema.addins.id });
      inserted += res.length;
    }
    summary.push(`demo add-ins: ${inserted} inserted, ${demoAddins.length - inserted} already present (${PUBLISH ? "published" : "drafts"})`);
  } else {
    summary.push("demo add-ins: skipped (set SEED_DEMO=1 to insert sample products)");
  }

  const email = process.env.ADMIN_BOOTSTRAP_EMAIL;
  const password = process.env.ADMIN_BOOTSTRAP_PASSWORD;
  const name = process.env.ADMIN_BOOTSTRAP_NAME || "Ali Eldeeb";
  if (email && password) {
    if (password.length < 10) console.warn("ADMIN_BOOTSTRAP_PASSWORD is shorter than 10 characters — use a stronger password in production.");
    const normalized = email.trim().toLowerCase();
    const existing = await db.select({ id: schema.users.id }).from(schema.users).where(eq(schema.users.emailNormalized, normalized)).limit(1);
    if (!existing[0]) {
      await db.insert(schema.users).values({ name, email: email.trim(), emailNormalized: normalized, passwordHash: hashPassword(password), role: "admin", emailVerifiedAt: new Date() });
      summary.push(`admin: created ${normalized}`);
    } else {
      await db.update(schema.users).set({ role: "admin" }).where(eq(schema.users.id, existing[0].id));
      summary.push(`admin: ${normalized} already exists (role ensured; password unchanged)`);
    }
  } else {
    summary.push("admin: skipped — set ADMIN_BOOTSTRAP_EMAIL and ADMIN_BOOTSTRAP_PASSWORD");
    console.warn("ADMIN_BOOTSTRAP_EMAIL / ADMIN_BOOTSTRAP_PASSWORD not set — no admin user created.");
  }

  console.log("\nSummary");
  for (const line of summary) console.log(`  • ${line}`);
  console.log("Done.");
}

main()
  .then(() => process.exit(0)) // embedded PGlite keeps the event loop alive; exit explicitly
  .catch((e) => {
    console.error(e);
    process.exit(1);
  });
