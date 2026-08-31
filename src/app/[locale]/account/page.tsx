import type { Metadata } from "next";
import Link from "next/link";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { users } from "@/db/schema";
import { getDictionary, tpl } from "@/i18n";
import { fmtCurrency, fmtDate, fmtDateTime, isLocale, withLocale, type Locale } from "@/i18n/config";
import { getCurrentUser } from "@/lib/auth/session";
import { listClicksForUser, listPurchasesForUser } from "@/lib/data/purchases";
import { getSiteSettings } from "@/lib/settings";
import { signOutAction } from "@/lib/actions/session";
import { cn } from "@/lib/utils";
import { Icon } from "@/components/site/Icons";
import { Reveal } from "@/components/motion/Reveal";
import { ProfileCard } from "@/components/site/account/ProfileCard";
import { PasswordForm } from "@/components/site/account/PasswordForm";
import { DeleteAccount } from "@/components/site/account/DeleteAccount";

type Params = Promise<{ locale: string }>;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { locale } = await params;
  const dict = await getDictionary(isLocale(locale) ? locale : "en");
  return { title: dict.account.title, robots: { index: false } };
}

const STATUS_TONE: Record<string, string> = {
  active: "badge-success",
  pending: "badge-warn",
  refunded: "badge-muted",
  cancelled: "badge-muted",
  expired: "badge-warn",
  revoked: "badge-danger",
};

export default async function AccountPage({ params }: { params: Params }) {
  const { locale: raw } = await params;
  const locale: Locale = isLocale(raw) ? raw : "en";
  const user = await getCurrentUser().catch(() => null);
  if (!user) redirect(`${withLocale(locale, "/signin")}?returnTo=${encodeURIComponent(withLocale(locale, "/account"))}`);

  const [dict, purchases, clicks, settings, jar, extra] = await Promise.all([
    getDictionary(locale),
    listPurchasesForUser(user.id),
    listClicksForUser(user.id),
    getSiteSettings(),
    cookies(),
    db.select({ deletionRequestedAt: users.deletionRequestedAt }).from(users).where(eq(users.id, user.id)).limit(1),
  ]);
  const consentRaw = jar.get("deeb_consent")?.value;
  const consent = consentRaw === "all" ? "all" : consentRaw === "essential" ? "essential" : null;
  const deletionRequestedAt = extra[0]?.deletionRequestedAt ?? null;
  const pick = (en: string | null, ar: string | null, fallback: string) => (locale === "ar" && ar ? ar : en) || fallback;
  const purchasedSlugs = new Set(purchases.map((p) => p.addinSlug));
  const statusLabel = (s: string) => (dict.status as Record<string, string>)[s] ?? s;
  const firstName = user.name.trim().split(/\s+/)[0] || user.name;

  return (
    <div className="section pt-10 sm:pt-14">
      <div className="container-x">
        {/* header */}
        <Reveal className="flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
          <div>
            <p className="eyebrow">{dict.account.title}</p>
            <h1 className="h-display mt-3 text-[34px] sm:text-[44px]">
              <span className="gradient-text">{tpl(dict.account.hello, { name: firstName })}</span>
            </h1>
            <p className="lead mt-3 max-w-xl">{dict.account.sub}</p>
          </div>
          <form action={signOutAction} className="flex flex-col items-start gap-1 md:items-end">
            <input type="hidden" name="locale" value={locale} />
            <button type="submit" className="btn btn-secondary btn-sm">
              <Icon name="logout" size={16} className="rtl:-scale-x-100" />
              {dict.common.signOut}
            </button>
            <span className="text-xs text-fg-3">{dict.account.signOutHint}</span>
          </form>
        </Reveal>

        <div className="mt-10 grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)] lg:gap-8">
          {/* main column */}
          <div className="space-y-6">
            <Reveal>
              <ProfileCard
                profile={{
                  name: user.name,
                  email: user.email,
                  company: user.company,
                  discipline: user.discipline,
                  memberSince: fmtDate(locale, user.createdAt),
                  lastSignIn: user.lastLoginAt ? fmtDateTime(locale, user.lastLoginAt) : null,
                  emailVerified: !!user.emailVerifiedAt,
                  authProvider: user.authProvider,
                }}
              />
            </Reveal>

            {/* confirmed purchases */}
            <Reveal as="section" className="card p-6 sm:p-7" aria-labelledby="purchases-title">
              <div className="flex items-center justify-between gap-4">
                <div>
                  <p className="eyebrow">{dict.account.activity}</p>
                  <h2 id="purchases-title" className="mt-2 font-display text-2xl font-bold">
                    {dict.account.purchases}
                  </h2>
                </div>
                <span className="badge badge-cyan tnum">{purchases.length}</span>
              </div>

              {purchases.length === 0 ? (
                <Empty icon="cart" title={dict.account.noPurchases} body={dict.account.noPurchasesHint} cta={{ href: withLocale(locale, "/addins"), label: dict.common.addins }} />
              ) : (
                <>
                  {/* table ≥ sm */}
                  <div className="table-wrap mt-6 hidden sm:block">
                    <table className="table">
                      <thead>
                        <tr>
                          <th>{dict.account.product}</th>
                          <th>{dict.account.order}</th>
                          <th>{dict.account.amount}</th>
                          <th>{dict.account.status}</th>
                          <th>{dict.account.date}</th>
                        </tr>
                      </thead>
                      <tbody>
                        {purchases.map((p) => (
                          <tr key={p.id}>
                            <td>
                              <Link href={withLocale(locale, `/addins/${p.addinSlug}`)} className="font-medium hover:text-brand-300">
                                {pick(p.addinNameEn, p.addinNameAr, p.addinSlug)}
                              </Link>
                              {p.isTest ? <span className="badge badge-warn ms-2">{dict.status.test}</span> : null}
                            </td>
                            <td className="tnum text-fg-2" dir="ltr">
                              {p.externalOrderId}
                            </td>
                            <td className="tnum">{p.amount ? fmtCurrency(locale, Number(p.amount), p.currency ?? "USD") : "—"}</td>
                            <td>
                              <span className={cn("badge", STATUS_TONE[p.status] ?? "badge-muted")}>
                                <span className="dot" aria-hidden="true" />
                                {statusLabel(p.status)}
                              </span>
                            </td>
                            <td className="tnum text-fg-2">{fmtDate(locale, p.purchasedAt)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  {/* cards < sm */}
                  <ul className="mt-6 space-y-3 sm:hidden">
                    {purchases.map((p) => (
                      <li key={p.id} className="rounded-xl border border-[var(--line-1)] bg-surface-2 p-4">
                        <div className="flex items-start justify-between gap-3">
                          <Link href={withLocale(locale, `/addins/${p.addinSlug}`)} className="font-medium">
                            {pick(p.addinNameEn, p.addinNameAr, p.addinSlug)}
                          </Link>
                          <span className={cn("badge shrink-0", STATUS_TONE[p.status] ?? "badge-muted")}>{statusLabel(p.status)}</span>
                        </div>
                        <dl className="mt-3 grid grid-cols-2 gap-2 text-[13px]">
                          <div>
                            <dt className="text-fg-3">{dict.account.amount}</dt>
                            <dd className="tnum">{p.amount ? fmtCurrency(locale, Number(p.amount), p.currency ?? "USD") : "—"}</dd>
                          </div>
                          <div>
                            <dt className="text-fg-3">{dict.account.date}</dt>
                            <dd className="tnum">{fmtDate(locale, p.purchasedAt)}</dd>
                          </div>
                          <div className="col-span-2">
                            <dt className="text-fg-3">{dict.account.order}</dt>
                            <dd className="tnum break-all" dir="ltr">
                              {p.externalOrderId} {p.isTest ? <span className="badge badge-warn ms-1">{dict.status.test}</span> : null}
                            </dd>
                          </div>
                        </dl>
                      </li>
                    ))}
                  </ul>
                  {settings.commerce.marketplaceUrl ? (
                    <p className="mt-4 text-[13px] text-fg-3">
                      <a href={settings.commerce.marketplaceUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 hover:text-brand-300">
                        {dict.account.manageLicense}
                        <Icon name="arrow-up-right" size={13} className="rtl:-scale-x-100" />
                      </a>
                    </p>
                  ) : null}
                </>
              )}
            </Reveal>

            {/* purchase attempts */}
            <Reveal as="section" className="card p-6 sm:p-7" aria-labelledby="clicks-title">
              <h2 id="clicks-title" className="font-display text-2xl font-bold">
                {dict.account.clicks}
              </h2>
              <p className="mt-1 text-[13.5px] text-fg-3">{dict.account.clicksHint}</p>
              {clicks.length === 0 ? (
                <Empty icon="activity" title={dict.account.noClicks} />
              ) : (
                <ul className="mt-5 divide-y divide-[var(--line-1)]">
                  {clicks.map((c) => {
                    const confirmed = purchasedSlugs.has(c.addinSlug);
                    return (
                      <li key={c.id} className="flex flex-col gap-2 py-3.5 sm:flex-row sm:items-center sm:justify-between">
                        <div className="min-w-0">
                          <Link href={withLocale(locale, `/addins/${c.addinSlug}`)} className="font-medium hover:text-brand-300">
                            {pick(c.addinNameEn, c.addinNameAr, c.addinSlug)}
                          </Link>
                          <p className="mt-0.5 text-[12.5px] text-fg-3">
                            {dict.account.attemptedAt} · <span className="tnum">{fmtDateTime(locale, c.createdAt)}</span>
                          </p>
                        </div>
                        <span className={cn("badge shrink-0", confirmed ? "badge-success" : "badge-muted")}>
                          <span className="dot" aria-hidden="true" />
                          {confirmed ? dict.status.confirmed : dict.account.pending}
                        </span>
                      </li>
                    );
                  })}
                </ul>
              )}
            </Reveal>
          </div>

          {/* side column */}
          <div className="space-y-6">
            <Reveal as="section" className="card p-6 sm:p-7" aria-labelledby="security-title">
              <p className="eyebrow">{dict.account.security}</p>
              <h2 id="security-title" className="mt-2 font-display text-xl font-bold">
                {dict.account.changePassword}
              </h2>
              <div className="mt-5">
                <PasswordForm />
              </div>
            </Reveal>

            <Reveal as="section" className="card p-6 sm:p-7" aria-labelledby="account-consent-title">
              <h2 id="account-consent-title" className="font-display text-xl font-bold">
                {dict.account.consent}
              </h2>
              <div className="mt-4 flex items-center justify-between gap-3">
                <span className={cn("badge", consent === "all" ? "badge-cyan" : consent === "essential" ? "badge-muted" : "badge-warn")}>
                  <span className="dot" aria-hidden="true" />
                  {consent === "all" ? dict.account.consentAll : consent === "essential" ? dict.account.consentEssential : dict.account.consentNone}
                </span>
                <button type="button" data-open-consent className="btn btn-secondary btn-sm">
                  {dict.account.changeConsent}
                </button>
              </div>
              <p className="mt-3 text-[12.5px] leading-relaxed text-fg-3">{dict.account.consentHint}</p>
            </Reveal>

            <Reveal as="section" className="card p-6 sm:p-7" aria-labelledby="danger-title">
              <h2 id="danger-title" className="font-display text-xl font-bold">
                {dict.account.dangerZone}
              </h2>
              <div className="mt-4">
                <DeleteAccount requestedLabel={deletionRequestedAt ? tpl(dict.account.deletePendingSince, { date: fmtDate(locale, deletionRequestedAt) }) : null} />
              </div>
            </Reveal>
          </div>
        </div>
      </div>
    </div>
  );
}

function Empty({ icon, title, body, cta }: { icon: "cart" | "activity"; title: string; body?: string; cta?: { href: string; label: string } }) {
  return (
    <div className="mt-6 flex flex-col items-center rounded-xl border border-dashed border-[var(--line-2)] px-5 py-9 text-center">
      <span className="grid h-11 w-11 place-items-center rounded-xl bg-brand-500/12 text-brand-300">
        <Icon name={icon} size={20} />
      </span>
      <p className="mt-3 font-medium">{title}</p>
      {body ? <p className="mt-1 max-w-sm text-[13.5px] text-fg-3">{body}</p> : null}
      {cta ? (
        <Link href={cta.href} className="btn btn-secondary btn-sm mt-4">
          {cta.label}
        </Link>
      ) : null}
    </div>
  );
}
