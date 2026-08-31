"use client";
import Image from "next/image";
import Link from "next/link";
import { useActionState, useMemo, useState, type ChangeEvent, type KeyboardEvent } from "react";
import { useLocale } from "@/components/site/LocaleProvider";
import { Icon } from "@/components/site/Icons";
import { createProduct, updateProduct, type ProductActionData } from "@/lib/actions/admin/products";
import type { ActionState } from "@/lib/actions/admin/shared";
import { withLocale } from "@/i18n/config";
import { cn, slugify } from "@/lib/utils";
import { ActionToast } from "./Toast";
import { Field } from "./Field";
import { GalleryField, SingleImageField, type GalleryValue } from "./ImageUploader";
import { StatusBadge } from "./StatusBadge";

export type ProductFormValues = {
  slug: string;
  categorySlug: string;
  featured: boolean;
  sortOrder: string;
  nameEn: string;
  nameAr: string;
  summaryEn: string;
  summaryAr: string;
  descriptionEn: string;
  descriptionAr: string;
  featuresEn: string;
  featuresAr: string;
  workflowEn: string;
  workflowAr: string;
  compatibility: string;
  limitationsEn: string;
  limitationsAr: string;
  faqsEn: string;
  faqsAr: string;
  version: string;
  releaseStatus: "stable" | "beta" | "coming_soon";
  priceLabelEn: string;
  priceLabelAr: string;
  externalUrl: string;
  lsVariantId: string;
  coverImage: string;
  coverAlt: string;
  gallery: GalleryValue[];
  videoUrl: string;
  docsUrl: string;
  seoTitleEn: string;
  seoTitleAr: string;
  seoDescEn: string;
  seoDescAr: string;
};

export type ProductMeta = { id: string; status: "draft" | "published"; updatedAt: string; publishedAt: string | null };
type Category = { slug: string; nameEn: string; nameAr: string };
type TabKey = "basics" | "contentEn" | "contentAr" | "commerce" | "media" | "seo";

const TAB_FIELDS: Record<TabKey, (keyof ProductFormValues)[]> = {
  basics: ["nameEn", "slug", "categorySlug", "featured", "sortOrder", "version", "releaseStatus"],
  contentEn: ["summaryEn", "descriptionEn", "featuresEn", "workflowEn", "compatibility", "limitationsEn", "faqsEn"],
  contentAr: ["nameAr", "summaryAr", "descriptionAr", "featuresAr", "workflowAr", "limitationsAr", "faqsAr"],
  commerce: ["priceLabelEn", "priceLabelAr", "externalUrl", "lsVariantId"],
  media: ["coverImage", "coverAlt", "gallery", "videoUrl", "docsUrl"],
  seo: ["seoTitleEn", "seoTitleAr", "seoDescEn", "seoDescAr"],
};

export function ProductForm({ mode, initial, meta, categories, initialBlocked }: { mode: "create" | "edit"; initial: ProductFormValues; meta?: ProductMeta; categories: Category[]; initialBlocked?: string[] }) {
  const { locale, dict } = useLocale();
  const p = dict.admin.products;
  const pf = dict.admin.productForm;
  const [v, setV] = useState<ProductFormValues>(initial);
  const [slugTouched, setSlugTouched] = useState(mode === "edit" || !!initial.slug);
  const [tab, setTab] = useState<TabKey>("basics");
  const [previewLang, setPreviewLang] = useState<"en" | "ar">(locale);
  const action = mode === "create" ? createProduct : updateProduct;
  const [state, formAction, pending] = useActionState(action, { ok: false } as ActionState<ProductActionData>);

  const errors = useMemo(() => {
    const e: Record<string, string> = { ...(state.errors ?? {}) };
    if (!state.stamp && initialBlocked?.length) for (const b of initialBlocked) e[b] = "required";
    return e;
  }, [state.errors, state.stamp, initialBlocked]);

  const set = (k: keyof ProductFormValues) => (e: ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
    const val = e.target.value;
    setV((cur) => {
      const next = { ...cur, [k]: val } as ProductFormValues;
      if (k === "nameEn" && !slugTouched) next.slug = slugify(val);
      return next;
    });
  };

  const tabs: { key: TabKey; label: string }[] = [
    { key: "basics", label: p.basic },
    { key: "contentEn", label: p.content },
    { key: "contentAr", label: p.contentAr },
    { key: "commerce", label: p.commerce },
    { key: "media", label: p.mediaSection },
    { key: "seo", label: p.seo },
  ];
  const tabHasError = (t: TabKey) => TAB_FIELDS[t].some((f) => errors[f]);
  const blockedFields = state.code === "publishBlocked" && state.data?.blockers ? state.data.blockers : initialBlocked && !state.stamp ? initialBlocked : null;
  const cat = categories.find((c) => c.slug === v.categorySlug);
  const previewName = previewLang === "ar" && v.nameAr ? v.nameAr : v.nameEn;
  const previewSummary = previewLang === "ar" && v.summaryAr ? v.summaryAr : v.summaryEn;
  const previewPrice = previewLang === "ar" && v.priceLabelAr ? v.priceLabelAr : v.priceLabelEn;
  const hasUrl = /^https:\/\//i.test(v.externalUrl);

  const onTabKey = (e: KeyboardEvent<HTMLDivElement>) => {
    const keys = tabs.map((t) => t.key);
    const i = keys.indexOf(tab);
    const rtl = (e.currentTarget.closest("[dir]") as HTMLElement | null)?.dir === "rtl" || document.documentElement.dir === "rtl";
    const forward = rtl ? "ArrowLeft" : "ArrowRight";
    const back = rtl ? "ArrowRight" : "ArrowLeft";
    let next: number | null = null;
    if (e.key === forward) next = (i + 1) % keys.length;
    else if (e.key === back) next = (i - 1 + keys.length) % keys.length;
    else if (e.key === "Home") next = 0;
    else if (e.key === "End") next = keys.length - 1;
    if (next === null) return;
    e.preventDefault();
    setTab(keys[next]);
    e.currentTarget.querySelector<HTMLButtonElement>(`#tab-${keys[next]}`)?.focus();
  };

  const inputCls = (k: keyof ProductFormValues) => cn("input", errors[k] && "border-danger");
  const invalid = (k: keyof ProductFormValues) => (errors[k] ? true : undefined);

  return (
    <form action={formAction} className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_320px]" noValidate>
      <input type="hidden" name="locale" value={locale} />
      {meta ? <input type="hidden" name="id" value={meta.id} /> : null}

      <div className="min-w-0 space-y-5">
        {/* tabs */}
        {/* WAI-ARIA tabs: single tab stop (roving tabindex) + Arrow/Home/End keys, arrows honoring RTL */}
        <div className="scroll-x -mx-1 flex gap-1 px-1" role="tablist" aria-label={p.title} onKeyDown={onTabKey}>
          {tabs.map((t) => (
            <button
              key={t.key}
              type="button"
              role="tab"
              id={`tab-${t.key}`}
              aria-selected={tab === t.key}
              aria-controls={`panel-${t.key}`}
              tabIndex={tab === t.key ? 0 : -1}
              className="form-tab"
              onClick={() => setTab(t.key)}
            >
              {t.label}
              {tabHasError(t.key) ? <span className="tab-err" aria-hidden="true" /> : null}
            </button>
          ))}
        </div>

        {blockedFields?.length ? (
          <div role="alert" className="flex items-start gap-2 rounded-xl border border-warn/40 bg-warn/10 px-4 py-3 text-sm text-warn">
            <Icon name="warn" size={16} className="mt-0.5 shrink-0" />
            <span>{pf.publishBlocked.replace("{fields}", blockedFields.join(", "))}</span>
          </div>
        ) : null}
        <ActionToast state={state} vars={{ fields: state.data?.blockers?.join(", ") ?? "" }} inline={state.code !== "publishBlocked"} />

        {/* BASICS */}
        <section role="tabpanel" id="panel-basics" aria-labelledby="tab-basics" hidden={tab !== "basics"} className="card space-y-5 p-5 sm:p-6">
          <div className="grid gap-5 md:grid-cols-2">
            <Field id="nameEn" label={`${p.name} (EN)`} error={errors.nameEn} required>
              <input id="nameEn" name="nameEn" className={inputCls("nameEn")} value={v.nameEn} onChange={set("nameEn")} maxLength={140} aria-invalid={invalid("nameEn")} required />
            </Field>
            <Field id="slug" label={p.slug} error={errors.slug} help={p.slugHint} required>
              <input
                id="slug"
                name="slug"
                className={cn(inputCls("slug"), "font-mono text-[14px]")}
                value={v.slug}
                dir="ltr"
                onChange={(e) => {
                  setSlugTouched(true);
                  setV((cur) => ({ ...cur, slug: slugify(e.target.value) || e.target.value.toLowerCase() }));
                }}
                maxLength={80}
                aria-invalid={invalid("slug")}
                required
              />
            </Field>
          </div>
          <div className="grid gap-5 md:grid-cols-3">
            <Field id="categorySlug" label={p.category} error={errors.categorySlug} help={categories.length ? undefined : pf.noCategories} required>
              <select id="categorySlug" name="categorySlug" className="select" value={v.categorySlug} onChange={set("categorySlug")} aria-invalid={invalid("categorySlug")}>
                {categories.map((c) => (
                  <option key={c.slug} value={c.slug}>
                    {locale === "ar" ? c.nameAr : c.nameEn}
                  </option>
                ))}
              </select>
            </Field>
            <Field id="version" label={p.versionField} error={errors.version}>
              <input id="version" name="version" className={inputCls("version")} value={v.version} onChange={set("version")} maxLength={40} dir="ltr" />
            </Field>
            <Field id="releaseStatus" label={p.releaseStatus} error={errors.releaseStatus}>
              <select id="releaseStatus" name="releaseStatus" className="select" value={v.releaseStatus} onChange={set("releaseStatus")}>
                <option value="stable">{pf.releaseStable}</option>
                <option value="beta">{pf.releaseBeta}</option>
                <option value="coming_soon">{pf.releaseComingSoon}</option>
              </select>
            </Field>
          </div>
          <div className="grid gap-5 md:grid-cols-2">
            <Field id="sortOrder" label={p.sortOrder} error={errors.sortOrder}>
              <input id="sortOrder" name="sortOrder" type="number" min={-1000} max={1000} className={inputCls("sortOrder")} value={v.sortOrder} onChange={set("sortOrder")} dir="ltr" />
            </Field>
            <label className="flex items-center gap-3 self-end rounded-xl border border-[var(--line-1)] bg-surface-1 px-4 py-3">
              <input type="checkbox" name="featured" className="checkbox" checked={v.featured} onChange={(e) => setV((c) => ({ ...c, featured: e.target.checked }))} />
              <span className="flex items-center gap-2 text-[14px] font-medium">
                <Icon name="star" size={16} className={v.featured ? "text-ember-400" : "text-fg-3"} />
                {p.featured}
              </span>
            </label>
          </div>
        </section>

        {/* CONTENT EN */}
        <section role="tabpanel" id="panel-contentEn" aria-labelledby="tab-contentEn" hidden={tab !== "contentEn"} className="card space-y-5 p-5 sm:p-6" lang="en" dir="ltr">
          <Field id="summaryEn" label={p.summary} error={errors.summaryEn} required>
            <input id="summaryEn" name="summaryEn" className={inputCls("summaryEn")} value={v.summaryEn} onChange={set("summaryEn")} maxLength={300} aria-invalid={invalid("summaryEn")} />
          </Field>
          <Field id="descriptionEn" label={p.description} error={errors.descriptionEn} help={`${p.descriptionHint} ${pf.markdownHint}`} required>
            <textarea id="descriptionEn" name="descriptionEn" className={cn("textarea min-h-[220px]", errors.descriptionEn && "border-danger")} value={v.descriptionEn} onChange={set("descriptionEn")} aria-invalid={invalid("descriptionEn")} />
          </Field>
          <div className="grid gap-5 md:grid-cols-2">
            <Field id="featuresEn" label={p.featuresList} error={errors.featuresEn} help={pf.lines} required>
              <textarea id="featuresEn" name="featuresEn" className={cn("textarea", errors.featuresEn && "border-danger")} value={v.featuresEn} onChange={set("featuresEn")} />
            </Field>
            <Field id="workflowEn" label={p.workflowList} error={errors.workflowEn} help={pf.lines} required>
              <textarea id="workflowEn" name="workflowEn" className={cn("textarea", errors.workflowEn && "border-danger")} value={v.workflowEn} onChange={set("workflowEn")} />
            </Field>
          </div>
          <div className="grid gap-5 md:grid-cols-2">
            <Field id="compatibility" label={p.compatibility} error={errors.compatibility} help={pf.lines} required>
              <textarea id="compatibility" name="compatibility" className={cn("textarea min-h-[110px]", errors.compatibility && "border-danger")} value={v.compatibility} onChange={set("compatibility")} />
            </Field>
            <Field id="limitationsEn" label={p.limitations} error={errors.limitationsEn}>
              <textarea id="limitationsEn" name="limitationsEn" className="textarea min-h-[110px]" value={v.limitationsEn} onChange={set("limitationsEn")} />
            </Field>
          </div>
          <Field id="faqsEn" label={p.faqs} error={errors.faqsEn} help={pf.faqHint}>
            <textarea id="faqsEn" name="faqsEn" className="textarea" value={v.faqsEn} onChange={set("faqsEn")} />
          </Field>
        </section>

        {/* CONTENT AR */}
        <section role="tabpanel" id="panel-contentAr" aria-labelledby="tab-contentAr" hidden={tab !== "contentAr"} className="card space-y-5 p-5 sm:p-6" lang="ar" dir="rtl">
          <div className="grid gap-5 md:grid-cols-2">
            <Field id="nameAr" label={`${p.name} (AR)`} error={errors.nameAr} required>
              <input id="nameAr" name="nameAr" className={inputCls("nameAr")} value={v.nameAr} onChange={set("nameAr")} maxLength={140} aria-invalid={invalid("nameAr")} />
            </Field>
            <Field id="summaryAr" label={p.summary} error={errors.summaryAr} required>
              <input id="summaryAr" name="summaryAr" className={inputCls("summaryAr")} value={v.summaryAr} onChange={set("summaryAr")} maxLength={300} aria-invalid={invalid("summaryAr")} />
            </Field>
          </div>
          <Field id="descriptionAr" label={p.description} error={errors.descriptionAr} help={`${p.descriptionHint} ${pf.markdownHint}`} required>
            <textarea id="descriptionAr" name="descriptionAr" className={cn("textarea min-h-[220px]", errors.descriptionAr && "border-danger")} value={v.descriptionAr} onChange={set("descriptionAr")} aria-invalid={invalid("descriptionAr")} />
          </Field>
          <div className="grid gap-5 md:grid-cols-2">
            <Field id="featuresAr" label={p.featuresList} error={errors.featuresAr} help={pf.lines}>
              <textarea id="featuresAr" name="featuresAr" className="textarea" value={v.featuresAr} onChange={set("featuresAr")} />
            </Field>
            <Field id="workflowAr" label={p.workflowList} error={errors.workflowAr} help={pf.lines}>
              <textarea id="workflowAr" name="workflowAr" className="textarea" value={v.workflowAr} onChange={set("workflowAr")} />
            </Field>
          </div>
          <div className="grid gap-5 md:grid-cols-2">
            <Field id="limitationsAr" label={p.limitations} error={errors.limitationsAr}>
              <textarea id="limitationsAr" name="limitationsAr" className="textarea min-h-[110px]" value={v.limitationsAr} onChange={set("limitationsAr")} />
            </Field>
            <Field id="faqsAr" label={p.faqs} error={errors.faqsAr} help={pf.faqHint}>
              <textarea id="faqsAr" name="faqsAr" className="textarea min-h-[110px]" value={v.faqsAr} onChange={set("faqsAr")} />
            </Field>
          </div>
        </section>

        {/* COMMERCE */}
        <section role="tabpanel" id="panel-commerce" aria-labelledby="tab-commerce" hidden={tab !== "commerce"} className="card space-y-5 p-5 sm:p-6">
          <div className="grid gap-5 md:grid-cols-2">
            <Field id="priceLabelEn" label={`${p.priceLabel} (EN)`} error={errors.priceLabelEn} required>
              <input id="priceLabelEn" name="priceLabelEn" className={inputCls("priceLabelEn")} value={v.priceLabelEn} onChange={set("priceLabelEn")} maxLength={120} aria-invalid={invalid("priceLabelEn")} />
            </Field>
            <Field id="priceLabelAr" label={`${p.priceLabel} (AR)`} error={errors.priceLabelAr} dir="rtl" lang="ar">
              <input id="priceLabelAr" name="priceLabelAr" className={inputCls("priceLabelAr")} value={v.priceLabelAr} onChange={set("priceLabelAr")} maxLength={120} />
            </Field>
          </div>
          <Field id="externalUrl" label={p.externalUrl} error={errors.externalUrl} help={p.externalUrlHint} required>
            <input id="externalUrl" name="externalUrl" type="url" className={inputCls("externalUrl")} value={v.externalUrl} onChange={set("externalUrl")} dir="ltr" placeholder="https://…" aria-invalid={invalid("externalUrl")} />
          </Field>
          {!hasUrl ? (
            <p className="flex items-center gap-2 text-[13px] text-warn">
              <Icon name="warn" size={14} />
              {p.missingUrlWarning}
            </p>
          ) : null}
          <Field id="lsVariantId" label={p.lsVariantId} error={errors.lsVariantId}>
            <input id="lsVariantId" name="lsVariantId" className="input" value={v.lsVariantId} onChange={set("lsVariantId")} dir="ltr" maxLength={60} />
          </Field>
        </section>

        {/* MEDIA */}
        <section role="tabpanel" id="panel-media" aria-labelledby="tab-media" hidden={tab !== "media"} className="card space-y-6 p-5 sm:p-6">
          <SingleImageField name="coverImage" altName="coverAlt" label={p.cover} hint={pf.coverHint} value={v.coverImage} alt={v.coverAlt} onChange={(n) => setV((c) => ({ ...c, coverImage: n.url, coverAlt: n.alt ?? "" }))} />
          <GalleryField name="gallery" label={p.gallery} hint={pf.galleryHint} value={v.gallery} onChange={(g) => setV((c) => ({ ...c, gallery: g }))} />
          <div className="grid gap-5 md:grid-cols-2">
            <Field id="videoUrl" label={p.video} error={errors.videoUrl}>
              <input id="videoUrl" name="videoUrl" type="url" className="input" value={v.videoUrl} onChange={set("videoUrl")} dir="ltr" placeholder="https://youtube.com/…" />
            </Field>
            <Field id="docsUrl" label={p.docsUrl} error={errors.docsUrl}>
              <input id="docsUrl" name="docsUrl" type="url" className="input" value={v.docsUrl} onChange={set("docsUrl")} dir="ltr" placeholder="https://…" />
            </Field>
          </div>
        </section>

        {/* SEO */}
        <section role="tabpanel" id="panel-seo" aria-labelledby="tab-seo" hidden={tab !== "seo"} className="card space-y-5 p-5 sm:p-6">
          <div className="grid gap-5 md:grid-cols-2">
            <Field id="seoTitleEn" label={`${p.seoTitle} (EN)`} error={errors.seoTitleEn}>
              <input id="seoTitleEn" name="seoTitleEn" className="input" value={v.seoTitleEn} onChange={set("seoTitleEn")} maxLength={160} />
            </Field>
            <Field id="seoTitleAr" label={`${p.seoTitle} (AR)`} error={errors.seoTitleAr} dir="rtl" lang="ar">
              <input id="seoTitleAr" name="seoTitleAr" className="input" value={v.seoTitleAr} onChange={set("seoTitleAr")} maxLength={160} />
            </Field>
            <Field id="seoDescEn" label={`${p.seoDescription} (EN)`} error={errors.seoDescEn}>
              <textarea id="seoDescEn" name="seoDescEn" className="textarea min-h-[100px]" value={v.seoDescEn} onChange={set("seoDescEn")} maxLength={320} />
            </Field>
            <Field id="seoDescAr" label={`${p.seoDescription} (AR)`} error={errors.seoDescAr} dir="rtl" lang="ar">
              <textarea id="seoDescAr" name="seoDescAr" className="textarea min-h-[100px]" value={v.seoDescAr} onChange={set("seoDescAr")} maxLength={320} />
            </Field>
          </div>
        </section>

        {/* actions */}
        <div className="sticky bottom-0 z-10 -mx-4 flex flex-wrap items-center gap-2 border-t border-[var(--line-1)] bg-surface-0/85 px-4 py-3 backdrop-blur-md sm:mx-0 sm:rounded-2xl sm:border">
          <button type="submit" name="intent" value="save" className="btn btn-secondary" disabled={pending} aria-busy={pending}>
            {pending ? dict.common.saving : mode === "create" ? pf.saveDraft : pf.saveChanges}
          </button>
          <button type="submit" name="intent" value="publish" className="btn btn-primary" disabled={pending} aria-busy={pending}>
            <Icon name="bolt" size={16} />
            {pf.saveAndPublish}
          </button>
          <span className="ms-auto text-[12.5px] text-fg-3">{pf.unsavedNote}</span>
        </div>
      </div>

      {/* preview */}
      <aside className="space-y-4 xl:sticky xl:top-[calc(var(--header-h)+24px)] xl:self-start">
        <div className="card p-4">
          <div className="mb-3 flex items-center justify-between gap-2">
            <p className="text-[12px] font-semibold uppercase tracking-[0.08em] text-fg-3 rtl:text-[13px] rtl:normal-case rtl:tracking-normal">{pf.previewTitle}</p>
            <div className="segmented" role="group" aria-label={pf.previewTitle}>
              <button type="button" aria-pressed={previewLang === "en"} onClick={() => setPreviewLang("en")}>
                EN
              </button>
              <button type="button" aria-pressed={previewLang === "ar"} onClick={() => setPreviewLang("ar")}>
                AR
              </button>
            </div>
          </div>
          <article className="card card-solid overflow-hidden" dir={previewLang === "ar" ? "rtl" : "ltr"} lang={previewLang}>
            <div className="relative aspect-[16/10] bg-surface-1">
              {v.coverImage ? <Image src={v.coverImage} alt={v.coverAlt} fill unoptimized sizes="320px" className="object-cover" /> : <div className="iso-grid absolute inset-0 grid place-items-center text-fg-4"><Icon name="cube" size={36} /></div>}
              {v.featured ? <span className="badge badge-ember absolute top-3 start-3">{dict.common.featured}</span> : null}
            </div>
            <div className="p-4">
              <div className="mb-2 flex flex-wrap items-center gap-2">
                <span className="badge badge-muted">{cat ? (previewLang === "ar" ? cat.nameAr : cat.nameEn) : v.categorySlug}</span>
                <StatusBadge dict={dict} kind="release" value={v.releaseStatus} />
              </div>
              <h3 className="font-display text-lg font-bold text-fg">{previewName || "—"}</h3>
              <p className="mt-1 line-clamp-3 text-[13.5px] text-fg-3">{previewSummary || "…"}</p>
              <div className="mt-3 flex items-center justify-between text-[13px]">
                <span className="font-semibold text-brand-200">{previewPrice || "—"}</span>
                <span className="text-fg-3 tnum" dir="ltr">
                  v{v.version || "1.0.0"}
                </span>
              </div>
            </div>
          </article>
          <p className="help">{pf.previewHint}</p>
        </div>
        {meta ? (
          <div className="card p-4 text-[13px] text-fg-3">
            <div className="flex items-center justify-between gap-2">
              <StatusBadge dict={dict} kind="product" value={meta.status} />
              {meta.status === "published" ? (
                <Link href={withLocale(locale, `/addins/${initial.slug}`)} className="btn btn-ghost btn-sm gap-1.5" target="_blank" rel="noopener">
                  <Icon name="external" size={14} />
                  {pf.viewPublic}
                </Link>
              ) : null}
            </div>
            <dl className="kv mt-3">
              <dt>{pf.lastUpdated}</dt>
              <dd>{new Intl.DateTimeFormat(locale === "ar" ? "ar-EG-u-nu-latn" : "en-GB", { dateStyle: "medium", timeStyle: "short" }).format(new Date(meta.updatedAt))}</dd>
              {meta.publishedAt ? (
                <>
                  <dt>{pf.publishedAt}</dt>
                  <dd>{new Intl.DateTimeFormat(locale === "ar" ? "ar-EG-u-nu-latn" : "en-GB", { dateStyle: "medium" }).format(new Date(meta.publishedAt))}</dd>
                </>
              ) : null}
            </dl>
          </div>
        ) : null}
      </aside>
    </form>
  );
}
