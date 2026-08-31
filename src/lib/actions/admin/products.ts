"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { and, eq, ne } from "drizzle-orm";
import { db } from "@/db";
import { addins, type NewAddin } from "@/db/schema";
import { audit } from "@/lib/audit";
import { fieldErrors, productSchema, publishBlockers, type ProductInput } from "@/lib/validation";
import { linesToArray, parseFaqLines, slugify } from "@/lib/utils";
import { withLocale } from "@/i18n/config";
import { bool, fail, guard, isAuthError, localeFrom, str, succeed, type ActionState } from "./shared";

function revalidatePublic() {
  revalidatePath("/[locale]", "layout");
  revalidatePath("/[locale]/addins", "layout");
}

function parseGallery(text: string | undefined): { url: string; alt?: string }[] {
  return linesToArray(text)
    .map((line) => {
      const [url, ...rest] = line.split("|");
      const alt = rest.join("|").trim();
      return { url: (url || "").trim(), ...(alt ? { alt } : {}) };
    })
    .filter((g) => /^https?:\/\//i.test(g.url));
}

function formToInput(fd: FormData): Record<string, unknown> {
  const keys = [
    "slug", "categorySlug", "sortOrder", "nameEn", "nameAr", "summaryEn", "summaryAr", "descriptionEn", "descriptionAr",
    "featuresEn", "featuresAr", "workflowEn", "workflowAr", "compatibility", "limitationsEn", "limitationsAr", "faqsEn", "faqsAr",
    "version", "releaseStatus", "priceLabelEn", "priceLabelAr", "externalUrl", "lsVariantId", "coverImage", "coverAlt", "gallery",
    "videoUrl", "docsUrl", "seoTitleEn", "seoTitleAr", "seoDescEn", "seoDescAr",
  ];
  const out: Record<string, unknown> = {};
  for (const k of keys) out[k] = str(fd, k);
  out.featured = bool(fd, "featured");
  if (!out.slug && typeof out.nameEn === "string") out.slug = slugify(out.nameEn);
  return out;
}

function toRow(p: ProductInput): Omit<NewAddin, "id" | "createdAt"> {
  return {
    slug: p.slug,
    categorySlug: p.categorySlug,
    featured: p.featured,
    sortOrder: p.sortOrder,
    nameEn: p.nameEn,
    nameAr: p.nameAr,
    summaryEn: p.summaryEn,
    summaryAr: p.summaryAr,
    descriptionEn: p.descriptionEn,
    descriptionAr: p.descriptionAr,
    featuresEn: linesToArray(p.featuresEn),
    featuresAr: linesToArray(p.featuresAr),
    workflowEn: linesToArray(p.workflowEn),
    workflowAr: linesToArray(p.workflowAr),
    compatibility: linesToArray(p.compatibility),
    limitationsEn: p.limitationsEn,
    limitationsAr: p.limitationsAr,
    faqsEn: parseFaqLines(p.faqsEn),
    faqsAr: parseFaqLines(p.faqsAr),
    version: p.version || "1.0.0",
    releaseStatus: p.releaseStatus,
    priceLabelEn: p.priceLabelEn,
    priceLabelAr: p.priceLabelAr,
    externalUrl: p.externalUrl || null,
    lsVariantId: p.lsVariantId || null,
    coverImage: p.coverImage || null,
    coverAlt: p.coverAlt || null,
    gallery: parseGallery(p.gallery),
    videoUrl: p.videoUrl || null,
    docsUrl: p.docsUrl || null,
    seoTitleEn: p.seoTitleEn || null,
    seoTitleAr: p.seoTitleAr || null,
    seoDescEn: p.seoDescEn || null,
    seoDescAr: p.seoDescAr || null,
    updatedAt: new Date(),
  };
}

async function slugTaken(slug: string, exceptId?: string): Promise<boolean> {
  const rows = await db
    .select({ id: addins.id })
    .from(addins)
    .where(exceptId ? and(eq(addins.slug, slug), ne(addins.id, exceptId)) : eq(addins.slug, slug))
    .limit(1);
  return rows.length > 0;
}

export type ProductActionData = { id?: string; blockers?: string[] };

/** Create (intent = draft | publish). Redirects to the edit page on success. */
export async function createProduct(_prev: ActionState<ProductActionData>, fd: FormData): Promise<ActionState<ProductActionData>> {
  let user;
  try {
    user = await guard();
  } catch (e) {
    return fail(isAuthError(e) ? "forbidden" : "error");
  }
  const locale = localeFrom(fd);
  const parsed = productSchema.safeParse(formToInput(fd));
  if (!parsed.success) return fail("validation", fieldErrors(parsed.error));
  const p = parsed.data;
  if (await slugTaken(p.slug)) return fail("slugTaken", { slug: "taken" });

  const wantPublish = str(fd, "intent") === "publish";
  const blockers = wantPublish ? publishBlockers(p) : [];
  const publish = wantPublish && blockers.length === 0;

  const [row] = await db
    .insert(addins)
    .values({ ...toRow(p), status: publish ? "published" : "draft", publishedAt: publish ? new Date() : null })
    .returning({ id: addins.id });
  await audit({ actorId: user.id, actorEmail: user.email, action: "product.create", target: row.id, meta: { slug: p.slug, published: publish } });
  revalidatePublic();
  if (wantPublish && blockers.length) {
    // saved as draft; surface the blockers on the edit page
    redirect(withLocale(locale, `/admin/products/${row.id}/edit?blocked=${encodeURIComponent(blockers.join(","))}`));
  }
  redirect(withLocale(locale, `/admin/products/${row.id}/edit?created=1`));
}

export async function updateProduct(_prev: ActionState<ProductActionData>, fd: FormData): Promise<ActionState<ProductActionData>> {
  let user;
  try {
    user = await guard();
  } catch (e) {
    return fail(isAuthError(e) ? "forbidden" : "error");
  }
  const id = str(fd, "id");
  if (!id) return fail("notFound");
  const parsed = productSchema.safeParse(formToInput(fd));
  if (!parsed.success) return fail("validation", fieldErrors(parsed.error));
  const p = parsed.data;
  if (await slugTaken(p.slug, id)) return fail("slugTaken", { slug: "taken" });

  const existing = (await db.select({ status: addins.status, publishedAt: addins.publishedAt }).from(addins).where(eq(addins.id, id)).limit(1))[0];
  if (!existing) return fail("notFound");

  const intent = str(fd, "intent"); // save | publish
  const blockers = publishBlockers(p);
  let status = existing.status;
  let publishedAt = existing.publishedAt;
  let code = "saved";
  if (intent === "publish") {
    if (blockers.length) {
      status = "draft";
      code = "publishBlocked";
    } else {
      status = "published";
      publishedAt = publishedAt ?? new Date();
    }
  } else if (existing.status === "published" && blockers.length) {
    // a published product that lost required fields falls back to draft (never publish incomplete content)
    status = "draft";
    code = "publishBlocked";
  }

  await db.update(addins).set({ ...toRow(p), status, publishedAt }).where(eq(addins.id, id));
  await audit({ actorId: user.id, actorEmail: user.email, action: "product.update", target: id, meta: { slug: p.slug, status, intent } });
  revalidatePublic();
  if (code === "publishBlocked") {
    const errors: Record<string, string> = {};
    for (const b of blockers) errors[b] = "required";
    return { ok: true, code, errors, data: { id, blockers }, stamp: Date.now() };
  }
  return succeed(code, { id });
}

export async function setPublished(_prev: ActionState<ProductActionData>, fd: FormData): Promise<ActionState<ProductActionData>> {
  let user;
  try {
    user = await guard();
  } catch (e) {
    return fail(isAuthError(e) ? "forbidden" : "error");
  }
  const id = str(fd, "id");
  const publish = bool(fd, "publish");
  const row = (await db.select().from(addins).where(eq(addins.id, id)).limit(1))[0];
  if (!row) return fail("notFound");
  if (publish) {
    const input = productSchema.safeParse({
      ...row,
      sortOrder: row.sortOrder,
      featuresEn: row.featuresEn.join("\n"),
      featuresAr: row.featuresAr.join("\n"),
      workflowEn: row.workflowEn.join("\n"),
      workflowAr: row.workflowAr.join("\n"),
      compatibility: row.compatibility.join("\n"),
      faqsEn: row.faqsEn.map((f) => `${f.q} | ${f.a}`).join("\n"),
      faqsAr: row.faqsAr.map((f) => `${f.q} | ${f.a}`).join("\n"),
      gallery: row.gallery.map((g) => (g.alt ? `${g.url} | ${g.alt}` : g.url)).join("\n"),
      externalUrl: row.externalUrl ?? "",
      lsVariantId: row.lsVariantId ?? "",
      coverImage: row.coverImage ?? "",
      coverAlt: row.coverAlt ?? "",
      videoUrl: row.videoUrl ?? "",
      docsUrl: row.docsUrl ?? "",
      seoTitleEn: row.seoTitleEn ?? "",
      seoTitleAr: row.seoTitleAr ?? "",
      seoDescEn: row.seoDescEn ?? "",
      seoDescAr: row.seoDescAr ?? "",
    });
    const blockers = input.success ? publishBlockers(input.data) : ["form"];
    if (blockers.length) {
      const errors: Record<string, string> = {};
      for (const b of blockers) errors[b] = "required";
      return { ok: false, code: "publishBlocked", errors, data: { id, blockers }, stamp: Date.now() };
    }
  }
  await db
    .update(addins)
    .set({ status: publish ? "published" : "draft", publishedAt: publish ? row.publishedAt ?? new Date() : row.publishedAt, updatedAt: new Date() })
    .where(eq(addins.id, id));
  await audit({ actorId: user.id, actorEmail: user.email, action: publish ? "product.publish" : "product.unpublish", target: id, meta: { slug: row.slug } });
  revalidatePublic();
  revalidatePath("/[locale]/admin/products", "page");
  return succeed(publish ? "published" : "unpublished", { id });
}

export async function toggleFeatured(_prev: ActionState<ProductActionData>, fd: FormData): Promise<ActionState<ProductActionData>> {
  let user;
  try {
    user = await guard();
  } catch (e) {
    return fail(isAuthError(e) ? "forbidden" : "error");
  }
  const id = str(fd, "id");
  const row = (await db.select({ featured: addins.featured, slug: addins.slug }).from(addins).where(eq(addins.id, id)).limit(1))[0];
  if (!row) return fail("notFound");
  await db.update(addins).set({ featured: !row.featured, updatedAt: new Date() }).where(eq(addins.id, id));
  await audit({ actorId: user.id, actorEmail: user.email, action: "product.feature", target: id, meta: { slug: row.slug, featured: !row.featured } });
  revalidatePublic();
  revalidatePath("/[locale]/admin/products", "page");
  return succeed("saved", { id });
}

export async function deleteProduct(_prev: ActionState<ProductActionData>, fd: FormData): Promise<ActionState<ProductActionData>> {
  let user;
  try {
    user = await guard();
  } catch (e) {
    return fail(isAuthError(e) ? "forbidden" : "error");
  }
  const id = str(fd, "id");
  const locale = localeFrom(fd);
  const row = (await db.select({ slug: addins.slug }).from(addins).where(eq(addins.id, id)).limit(1))[0];
  if (!row) return fail("notFound");
  await db.delete(addins).where(eq(addins.id, id));
  await audit({ actorId: user.id, actorEmail: user.email, action: "product.delete", target: id, meta: { slug: row.slug } });
  revalidatePublic();
  revalidatePath("/[locale]/admin/products", "page");
  if (str(fd, "redirect") === "list") redirect(withLocale(locale, "/admin/products?deleted=1"));
  return succeed("deleted", { id });
}
