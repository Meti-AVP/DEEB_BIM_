"use client";
import { useActionState, useState, type ChangeEvent } from "react";
import { useLocale } from "@/components/site/LocaleProvider";
import { Icon } from "@/components/site/Icons";
import { saveSiteAction } from "@/lib/actions/admin/site";
import type { ActionState } from "@/lib/actions/admin/shared";
import type { SiteSettings } from "@/lib/settings";
import { ActionToast } from "./Toast";
import { Field } from "./Field";
import { SingleImageField } from "./ImageUploader";
import { cn } from "@/lib/utils";

type V = Record<string, string>;

function fromSettings(s: SiteSettings): V {
  return {
    taglineEn: s.brand.taglineEn,
    taglineAr: s.brand.taglineAr,
    heroTitleEn: s.brand.heroTitleEn,
    heroTitleAr: s.brand.heroTitleAr,
    heroDescEn: s.brand.heroDescEn,
    heroDescAr: s.brand.heroDescAr,
    logoUrl: s.brand.logoUrl ?? "",
    founderName: s.about.founderName,
    founderNameAr: s.about.founderNameAr,
    founderTitleEn: s.about.founderTitleEn,
    founderTitleAr: s.about.founderTitleAr,
    bioEn: s.about.bioEn,
    bioAr: s.about.bioAr,
    storyEn: s.about.storyEn,
    storyAr: s.about.storyAr,
    focusEn: s.about.focusEn.join("\n"),
    focusAr: s.about.focusAr.join("\n"),
    photoUrl: s.about.photoUrl ?? "",
    buildingSince: s.about.buildingSince,
    linkedin: s.links.linkedin,
    youtube: s.links.youtube,
    github: s.links.github,
    email: s.links.email,
    whatsapp: s.links.whatsapp,
    website: s.links.website,
    marketplaceName: s.commerce.marketplaceName,
    marketplaceUrl: s.commerce.marketplaceUrl,
    attributionWindowDays: String(s.commerce.attributionWindowDays),
    privacyEn: s.legal.privacyEn,
    privacyAr: s.legal.privacyAr,
    termsEn: s.legal.termsEn,
    termsAr: s.legal.termsAr,
    legalUpdatedAt: s.legal.updatedAt,
  };
}

export function SiteForm({ settings }: { settings: SiteSettings }) {
  const { locale, dict } = useLocale();
  const [v, setV] = useState<V>(() => fromSettings(settings));
  const [requireSignIn, setRequireSignIn] = useState(settings.commerce.requireSignInBeforePurchase);
  const [passEmail, setPassEmail] = useState(settings.commerce.passEmailToStore);
  const [state, action, pending] = useActionState(saveSiteAction, { ok: false } as ActionState);
  const s = dict.admin.site;
  const su = dict.admin.siteUi;
  const err = state.errors ?? {};
  const set = (k: string) => (e: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setV((c) => ({ ...c, [k]: e.target.value }));

  const pair = ({ k, label, textarea, help, rows }: { k: string; label: string; textarea?: boolean; help?: string; rows?: number }) => (
    <div className="grid gap-4 md:grid-cols-2">
      <Field id={`${k}En`} label={`${label} — ${su.en}`} error={err[`${k}En`]} help={help} lang="en" dir="ltr">
        {textarea ? <textarea id={`${k}En`} name={`${k}En`} className={cn("textarea", err[`${k}En`] && "border-danger")} rows={rows ?? 5} value={v[`${k}En`]} onChange={set(`${k}En`)} /> : <input id={`${k}En`} name={`${k}En`} className={cn("input", err[`${k}En`] && "border-danger")} value={v[`${k}En`]} onChange={set(`${k}En`)} />}
      </Field>
      <Field id={`${k}Ar`} label={`${label} — ${su.ar}`} error={err[`${k}Ar`]} help={help} lang="ar" dir="rtl">
        {textarea ? <textarea id={`${k}Ar`} name={`${k}Ar`} className={cn("textarea", err[`${k}Ar`] && "border-danger")} rows={rows ?? 5} value={v[`${k}Ar`]} onChange={set(`${k}Ar`)} /> : <input id={`${k}Ar`} name={`${k}Ar`} className={cn("input", err[`${k}Ar`] && "border-danger")} value={v[`${k}Ar`]} onChange={set(`${k}Ar`)} />}
      </Field>
    </div>
  );


  return (
    <form action={action} className="space-y-6" noValidate>
      <input type="hidden" name="locale" value={locale} />
      <nav className="scroll-x -mx-1 flex gap-2 px-1" aria-label={s.title}>
        {[
          ["brand", s.brand],
          ["about", s.about],
          ["links", s.links],
          ["behaviour", s.settings],
          ["legal", su.legal],
        ].map(([id, label]) => (
          <a key={id} href={`#${id}`} className="chip">
            {label}
          </a>
        ))}
      </nav>

      <section id="brand" className="card space-y-5 p-5 sm:p-6" aria-labelledby="brand-h">
        <h2 id="brand-h" className="font-display text-lg font-bold">{s.brand}</h2>
        {pair({ k: "tagline", label: s.tagline })}
        {pair({ k: "heroTitle", label: s.heroTitle, help: su.heroHint })}
        {pair({ k: "heroDesc", label: s.heroDesc, textarea: true, rows: 3, help: su.heroHint })}
        <SingleImageField name="logoUrl" label={su.logo} hint={su.logoHint} value={v.logoUrl} onChange={(n) => setV((c) => ({ ...c, logoUrl: n.url }))} />
      </section>

      <section id="about" className="card space-y-5 p-5 sm:p-6" aria-labelledby="about-h">
        <h2 id="about-h" className="font-display text-lg font-bold">{s.about}</h2>
        <div className="grid gap-4 md:grid-cols-2">
          <Field id="founderName" label={`${s.founderName} — ${su.en}`} error={err.founderName} lang="en" dir="ltr">
            <input id="founderName" name="founderName" className="input" value={v.founderName} onChange={set("founderName")} />
          </Field>
          <Field id="founderNameAr" label={`${s.founderName} — ${su.ar}`} error={err.founderNameAr} lang="ar" dir="rtl">
            <input id="founderNameAr" name="founderNameAr" className="input" value={v.founderNameAr} onChange={set("founderNameAr")} />
          </Field>
        </div>
        {pair({ k: "founderTitle", label: s.founderTitle })}
        {pair({ k: "bio", label: s.founderBio, textarea: true, rows: 4 })}
        {pair({ k: "story", label: s.founderStory, textarea: true, rows: 7, help: dict.admin.productForm.markdownHint })}
        {pair({ k: "focus", label: s.founderFocus, textarea: true, rows: 4, help: su.focusHint })}
        <div className="grid gap-5 grid-cols-1 md:grid-cols-[minmax(0,1fr)_200px]">
          <SingleImageField name="photoUrl" label={su.photo} value={v.photoUrl} onChange={(n) => setV((c) => ({ ...c, photoUrl: n.url }))} />
          <Field id="buildingSince" label={su.buildingSince} error={err.buildingSince}>
            <input id="buildingSince" name="buildingSince" className="input" inputMode="numeric" maxLength={4} value={v.buildingSince} onChange={set("buildingSince")} dir="ltr" />
          </Field>
        </div>
      </section>

      <section id="links" className="card space-y-5 p-5 sm:p-6" aria-labelledby="links-h">
        <h2 id="links-h" className="font-display text-lg font-bold">{s.links}</h2>
        <div className="grid gap-4 md:grid-cols-2">
          {[
            ["linkedin", s.linkedin, "https://linkedin.com/in/…"],
            ["youtube", s.youtube, "https://youtube.com/@…"],
            ["github", s.github, "https://github.com/…"],
            ["website", su.website, "https://…"],
          ].map(([k, label, ph]) => (
            <Field key={k} id={k} label={label} error={err[k]}>
              <input id={k} name={k} type="url" className={cn("input", err[k] && "border-danger")} value={v[k]} onChange={set(k)} placeholder={ph} dir="ltr" />
            </Field>
          ))}
          <Field id="email" label={s.email} error={err.email}>
            <input id="email" name="email" type="email" className={cn("input", err.email && "border-danger")} value={v.email} onChange={set("email")} dir="ltr" />
          </Field>
          <Field id="whatsapp" label={s.whatsapp} error={err.whatsapp} help={su.whatsappHint}>
            <input id="whatsapp" name="whatsapp" inputMode="numeric" className={cn("input", err.whatsapp && "border-danger")} value={v.whatsapp} onChange={set("whatsapp")} dir="ltr" />
          </Field>
        </div>
      </section>

      <section id="behaviour" className="card space-y-5 p-5 sm:p-6" aria-labelledby="behaviour-h">
        <h2 id="behaviour-h" className="font-display text-lg font-bold">{s.settings}</h2>
        <div className="grid gap-4 md:grid-cols-2">
          <Field id="marketplaceName" label={s.marketplaceName} error={err.marketplaceName}>
            <input id="marketplaceName" name="marketplaceName" className="input" value={v.marketplaceName} onChange={set("marketplaceName")} />
          </Field>
          <Field id="marketplaceUrl" label={su.marketplaceUrl} error={err.marketplaceUrl}>
            <input id="marketplaceUrl" name="marketplaceUrl" type="url" className={cn("input", err.marketplaceUrl && "border-danger")} value={v.marketplaceUrl} onChange={set("marketplaceUrl")} dir="ltr" />
          </Field>
        </div>
        <div className="grid gap-4 grid-cols-1 md:grid-cols-[minmax(0,1fr)_220px]">
          <div className="space-y-3">
            <label className="flex items-start gap-3 rounded-xl border border-[var(--line-1)] bg-surface-1 px-4 py-3">
              <input type="checkbox" name="requireSignInBeforePurchase" className="checkbox mt-1" checked={requireSignIn} onChange={(e) => setRequireSignIn(e.target.checked)} />
              <span>
                <span className="block text-[14px] font-medium">{s.requireSignIn}</span>
                <span className="block text-[12.5px] text-fg-3">{su.requireSignInHint}</span>
              </span>
            </label>
            <label className="flex items-start gap-3 rounded-xl border border-[var(--line-1)] bg-surface-1 px-4 py-3">
              <input type="checkbox" name="passEmailToStore" className="checkbox mt-1" checked={passEmail} onChange={(e) => setPassEmail(e.target.checked)} />
              <span>
                <span className="block text-[14px] font-medium">{su.passEmail}</span>
                <span className="block text-[12.5px] text-fg-3">{su.passEmailHint}</span>
              </span>
            </label>
          </div>
          <Field id="attributionWindowDays" label={s.attributionWindow} error={err.attributionWindowDays} help={su.attributionHint}>
            <input id="attributionWindowDays" name="attributionWindowDays" type="number" min={7} max={120} className={cn("input", err.attributionWindowDays && "border-danger")} value={v.attributionWindowDays} onChange={set("attributionWindowDays")} dir="ltr" />
          </Field>
        </div>
      </section>

      <section id="legal" className="card space-y-5 p-5 sm:p-6" aria-labelledby="legal-h">
        <h2 id="legal-h" className="font-display text-lg font-bold">{su.legal}</h2>
        {pair({ k: "privacy", label: su.privacy, textarea: true, rows: 10, help: dict.admin.productForm.markdownHint })}
        {pair({ k: "terms", label: su.terms, textarea: true, rows: 10, help: dict.admin.productForm.markdownHint })}
        <Field id="legalUpdatedAt" label={su.legalUpdated} error={err.legalUpdatedAt} className="max-w-xs">
          <input id="legalUpdatedAt" name="legalUpdatedAt" type="date" className={cn("input", err.legalUpdatedAt && "border-danger")} value={v.legalUpdatedAt} onChange={set("legalUpdatedAt")} dir="ltr" />
        </Field>
      </section>

      <div className="sticky bottom-0 z-10 -mx-4 flex flex-wrap items-center gap-3 border-t border-[var(--line-1)] bg-surface-0/85 px-4 py-3 backdrop-blur-md sm:mx-0 sm:rounded-2xl sm:border">
        <button type="submit" className="btn btn-primary" disabled={pending} aria-busy={pending}>
          <Icon name="check" size={16} />
          {pending ? dict.common.saving : dict.common.save}
        </button>
        <div className="min-w-0 flex-1">
          <ActionToast state={state} inline />
        </div>
      </div>
    </form>
  );
}
