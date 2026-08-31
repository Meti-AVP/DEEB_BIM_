import Link from "next/link";
import type { Locale } from "@/i18n/config";
import { withLocale } from "@/i18n/config";
import { tpl } from "@/i18n";
import type { Dictionary } from "@/i18n/dictionaries/en";
import type { AddinView } from "@/lib/data/addins";
import type { SiteSettings } from "@/lib/settings";
import { Icon } from "@/components/site/Icons";
import { releaseBadge } from "@/components/site/catalog/AddinCard";
import { cn } from "@/lib/utils";

export type PurchaseProps = {
  locale: Locale;
  dict: Dictionary;
  addin: Pick<AddinView, "slug" | "name" | "priceLabel" | "version" | "releaseStatus" | "hasStoreUrl" | "docsUrl">;
  settings: SiteSettings;
  /** whether a user is signed in (from getCurrentUser()) */
  signedIn: boolean;
};

export function purchaseHref(slug: string, locale: Locale) {
  return `/api/purchase/redirect/${encodeURIComponent(slug)}?locale=${locale}`;
}

/** Server component: the CTA always goes through the tracked redirect; the store URL is never rendered. */
export function PurchasePanel(props: PurchaseProps) {
  const { locale, dict, addin, settings } = props;
  const rel = releaseBadge(addin.releaseStatus, dict);
  const steps = [dict.product.stepEvaluate, dict.product.stepAccount, dict.product.stepLicense];

  return (
    <aside aria-label={dict.product.purchaseAria} className="card card-solid p-6 shadow-[var(--shadow-pop)]">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-[12px] font-semibold uppercase tracking-[0.08em] text-fg-3 rtl:tracking-normal rtl:normal-case">{dict.product.priceLabel}</p>
          <p className={cn("mt-1 font-display text-[26px] font-bold leading-tight", addin.priceLabel ? "text-ember-300" : "text-fg-2")}>
            {addin.priceLabel || dict.common.unknown}
          </p>
        </div>
        <div className="flex flex-col items-end gap-1.5">
          <span className="badge badge-cyan tnum" dir="ltr">
            v{addin.version}
          </span>
          <span className={rel.className}>
            <span className="dot" />
            {rel.label}
          </span>
        </div>
      </div>

      {/* stacked on the narrowest screens (no room for three labelled steps in a row at 320px), a trail from sm: */}
      <ol className="mt-6 flex flex-col gap-2 sm:flex-row sm:items-center" aria-label={dict.product.stepsTrail}>
        {steps.map((s, i) => (
          <li key={s} className="flex min-w-0 items-center gap-2 sm:flex-1">
            <span className="flex min-w-0 items-center gap-1.5 text-[12.5px] font-medium text-fg-2">
              <span className="grid h-5 w-5 shrink-0 place-items-center rounded-full bg-brand-500/15 text-[10.5px] font-bold text-brand-300 tnum">{i + 1}</span>
              <span className="truncate">{s}</span>
            </span>
            {i < steps.length - 1 ? <span aria-hidden="true" className="hidden h-px flex-1 bg-gradient-to-r from-brand-400/50 to-transparent sm:block rtl:bg-gradient-to-l" /> : null}
          </li>
        ))}
      </ol>

      <div className="mt-6">
        <PurchaseCta {...props} size="lg" />
      </div>

      <div className="mt-5 flex items-start gap-2.5 rounded-xl border border-[var(--line-1)] bg-surface-1/70 p-3.5 text-[12.5px] leading-relaxed text-fg-2">
        <Icon name="shield" size={16} className="mt-0.5 shrink-0 text-brand-300" />
        <div>
          <p>{dict.product.externalNotice}</p>
          <p className="mt-1 text-fg-3">
            {tpl(dict.product.storeLine, { store: settings.commerce.marketplaceName })} · {dict.product.licenseNote}
          </p>
        </div>
      </div>

      {addin.docsUrl ? (
        <a href={addin.docsUrl} target="_blank" rel="noopener noreferrer" className="btn btn-ghost btn-sm mt-3 w-full">
          <Icon name="doc" size={16} />
          {dict.product.docs}
          <Icon name="arrow-up-right" size={14} className="rtl:-scale-x-100" />
        </a>
      ) : null}
      <Link href={withLocale(locale, `/contact?addin=${encodeURIComponent(addin.slug)}`)} className="btn btn-ghost btn-sm mt-1 w-full">
        <Icon name="mail" size={16} />
        {dict.product.contactAbout}
      </Link>
    </aside>
  );
}

/** The primary action (shared by the desktop panel and the mobile bottom bar). */
export function PurchaseCta({ locale, dict, addin, settings, signedIn, size = "lg", compact = false }: PurchaseProps & { size?: "lg" | "md"; compact?: boolean }) {
  const needsSignIn = settings.commerce.requireSignInBeforePurchase && !signedIn;
  // compact (bottom bar) = short label + small button so it fits next to the name/price column at 320px
  const btnCls = cn("btn btn-primary w-full", size === "lg" ? "btn-lg" : "btn-sm");
  if (!addin.hasStoreUrl) {
    return (
      <div>
        <span className={btnCls} aria-disabled="true" role="button" tabIndex={-1}>
          {compact ? dict.product.purchaseUnavailableShort : dict.product.purchaseUnavailable}
        </span>
        {!compact ? <p className="help mt-2 text-center">{dict.product.purchaseUnavailableHint}</p> : null}
      </div>
    );
  }
  const label = compact ? (needsSignIn ? dict.product.signInShort : dict.product.purchaseShort) : needsSignIn ? dict.product.signInToPurchase : dict.product.purchase;
  return (
    <div>
      <a
        href={purchaseHref(addin.slug, locale)}
        rel="nofollow"
        className={btnCls}
        aria-label={compact ? (needsSignIn ? dict.product.signInToPurchase : dict.product.purchase) : undefined}
      >
        <span className="sheen" aria-hidden="true" />
        {needsSignIn ? <Icon name="user" size={compact ? 16 : 18} /> : <Icon name="cart" size={compact ? 16 : 18} />}
        <span className="truncate">{label}</span>
      </a>
      {!compact ? <p className="help mt-2 text-center">{needsSignIn ? dict.product.signInHint : dict.product.purchaseSub}</p> : null}
    </div>
  );
}

/**
 * Bottom bar for small screens so the primary action is always reachable.
 * Rendered as the LAST child of the product <article> with `position: sticky; bottom: 0`: it pins while the
 * article is on screen and scrolls away with the footer, so nothing in the footer is ever covered.
 * `data-bottom-bar` lets the consent banner offset itself above it (globals.css: --bottom-bar-h).
 */
export function MobilePurchaseBar(props: PurchaseProps) {
  const { dict, addin } = props;
  return (
    <div className="sticky bottom-0 z-40 lg:hidden" data-bottom-bar="" style={{ paddingBottom: "env(safe-area-inset-bottom)" }}>
      <div className="glass-nav border-t border-[var(--line-2)] px-4 py-3">
        <div className="mx-auto flex max-w-2xl items-center gap-3">
          <div className="min-w-0 flex-1">
            <p className="truncate text-[13px] font-semibold text-fg">{addin.name}</p>
            <p className={cn("truncate text-[13px]", addin.priceLabel ? "text-ember-300" : "text-fg-3")}>{addin.priceLabel || dict.product.priceLabel}</p>
          </div>
          <div className="w-[min(52%,240px)] shrink-0">
            <PurchaseCta {...props} size="md" compact />
          </div>
        </div>
      </div>
    </div>
  );
}
