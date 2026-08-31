import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAdminPage } from "@/lib/auth/guard";
import { fmtCurrency, fmtDateTime, isLocale, withLocale } from "@/i18n/config";
import { getDictionary } from "@/i18n";
import { getPurchase } from "@/lib/data/admin";
import { PageHeader, SectionCard } from "@/components/admin/PageHeader";
import { StatusBadge } from "@/components/admin/StatusBadge";
import { LinkUserForm } from "@/components/admin/LinkUserForm";
import { CopyButton } from "@/components/admin/CopyButton";
import { DirIcon, Icon } from "@/components/site/Icons";

export default async function PurchaseDetailPage({ params }: { params: Promise<{ locale: string; id: string }> }) {
  const { locale, id } = await params;
  if (!isLocale(locale)) notFound();
  await requireAdminPage(locale);
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const [dict, o] = await Promise.all([getDictionary(locale), getPurchase(id)]);
  if (!o) notFound();
  const a = dict.admin;
  const meta = (o.rawMeta ?? {}) as { source?: string; customer_ref?: string | null; event_time?: string | null; warnings?: string[] };
  const warnings = Array.isArray(meta.warnings) ? meta.warnings : [];
  const warnText = (w: string) => (a.purchasesUi as Record<string, string>)[`w_${w}`] ?? w;
  const productName = (locale === "ar" && o.addinNameAr ? o.addinNameAr : o.addinNameEn) || o.addinSlug;

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow={a.purchases.detail}
        title={o.externalOrderId}
        sub={`${o.provider} · ${fmtDateTime(locale, o.purchasedAt)}`}
        actions={
          <>
            <StatusBadge dict={dict} kind="purchase" value={o.status} />
            <StatusBadge dict={dict} kind="match" value={o.matchStatus} />
            {o.isTest ? <span className="badge badge-muted">{a.ui.test}</span> : null}
            <Link href={withLocale(locale, "/admin/purchases")} className="btn btn-ghost btn-sm">
              <DirIcon name="arrow" size={15} className="rotate-180" />
              {a.purchasesUi.backToList}
            </Link>
          </>
        }
      />

      <div className="grid gap-6 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <div className="space-y-6">
          <SectionCard id="order" title={a.purchases.detail}>
            <dl className="kv">
              <dt>{a.purchases.order}</dt>
              <dd className="flex flex-wrap items-center gap-2">
                <span className="code" dir="ltr">{o.externalOrderId}</span>
                <CopyButton value={o.externalOrderId} iconOnly className="h-8 w-8" />
              </dd>
              <dt>{a.purchases.provider}</dt>
              <dd>{o.provider}</dd>
              <dt>{a.purchases.product}</dt>
              <dd>
                {o.addinId ? (
                  <Link href={withLocale(locale, `/admin/products/${o.addinId}/edit`)} className="text-brand-200 hover:text-brand-100">
                    {productName}
                  </Link>
                ) : (
                  <span>{productName}</span>
                )}
                <span className="ms-2 font-mono text-[12px] text-fg-3" dir="ltr">
                  /{o.addinSlug}
                </span>
              </dd>
              <dt>{a.purchases.amount}</dt>
              <dd className="tnum">{o.amount ? fmtCurrency(locale, Number(o.amount), o.currency ?? "USD") : "—"}</dd>
              <dt>{a.purchases.license}</dt>
              <dd><StatusBadge dict={dict} kind="purchase" value={o.status} /></dd>
              <dt>{a.purchases.purchasedAt}</dt>
              <dd className="tnum">{fmtDateTime(locale, o.purchasedAt)}</dd>
              <dt>{a.purchasesUi.createdAt}</dt>
              <dd className="tnum">{fmtDateTime(locale, o.createdAt)}</dd>
              <dt>{a.purchasesUi.updatedAt}</dt>
              <dd className="tnum">{fmtDateTime(locale, o.updatedAt)}</dd>
            </dl>
          </SectionCard>

          <SectionCard id="attribution" title={a.purchases.match}>
            <dl className="kv">
              <dt>{a.purchases.match}</dt>
              <dd><StatusBadge dict={dict} kind="match" value={o.matchStatus} /></dd>
              <dt>{a.purchases.customer}</dt>
              <dd>
                {o.userId ? (
                  <>
                    <span className="font-medium">{o.userName}</span>
                    <span className="ms-2 text-fg-3" dir="ltr">
                      {o.userEmail}
                    </span>
                  </>
                ) : (
                  <span className="text-fg-3">{a.ui.anonymous}</span>
                )}
              </dd>
              <dt>{dict.auth.email}</dt>
              <dd dir="ltr">{o.email ?? "—"}</dd>
              <dt>{a.purchases.clickId}</dt>
              <dd>{o.clickId ? <span className="code" dir="ltr">{o.clickId}</span> : "—"}</dd>
              <dt>{a.purchasesUi.visitor}</dt>
              <dd>{o.visitorId ? <span className="code" dir="ltr">{o.visitorId.slice(0, 8)}…</span> : "—"}</dd>
              <dt>{a.purchasesUi.customerRef}</dt>
              <dd dir="ltr">{meta.customer_ref ?? "—"}</dd>
              <dt>{a.purchasesUi.eventId}</dt>
              <dd dir="ltr">{o.providerEventId ?? "—"}</dd>
              <dt>{a.purchasesUi.source}</dt>
              <dd>{meta.source ?? "—"}</dd>
            </dl>
          </SectionCard>
        </div>

        <div className="space-y-6">
          <SectionCard id="warnings" title={a.purchasesUi.warnings}>
            {warnings.length === 0 ? (
              <p className="flex items-center gap-2 text-[14px] text-success">
                <Icon name="check" size={16} />
                {a.purchasesUi.noWarnings}
              </p>
            ) : (
              <ul className="space-y-2">
                {warnings.map((w) => (
                  <li key={w} className="flex items-start gap-2 rounded-xl border border-warn/30 bg-warn/8 px-3 py-2.5 text-[13.5px] text-fg-2">
                    <Icon name="warn" size={15} className="mt-0.5 shrink-0 text-warn" />
                    <span>
                      {warnText(w)} <span className="code ms-1 text-[11px]">{w}</span>
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </SectionCard>
          <SectionCard id="link" title={a.purchases.link}>
            <LinkUserForm purchaseId={o.id} currentEmail={o.userEmail ?? o.email} />
          </SectionCard>
        </div>
      </div>
    </div>
  );
}
