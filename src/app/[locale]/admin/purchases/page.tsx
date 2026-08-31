import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAdminPage } from "@/lib/auth/guard";
import { fmtCurrency, fmtDateTime, isLocale, withLocale } from "@/i18n/config";
import { getDictionary } from "@/i18n";
import { clampPage, isMatchStatus, isPurchaseStatus, listPurchases, MATCH_STATUSES, PURCHASE_STATUSES } from "@/lib/data/admin";
import { maskEmail } from "@/lib/data/analytics";
import { PageHeader } from "@/components/admin/PageHeader";
import { SearchBox } from "@/components/admin/SearchBox";
import { Pagination } from "@/components/admin/Pagination";
import { EmptyState } from "@/components/admin/EmptyState";
import { StatusBadge } from "@/components/admin/StatusBadge";
import { FilterSelect } from "@/components/admin/FilterSelect";
import { TableWrap, Td, Th } from "@/components/admin/DataTable";
import { Icon } from "@/components/site/Icons";

export default async function PurchasesPage({ params, searchParams }: { params: Promise<{ locale: string }>; searchParams: Promise<{ q?: string; status?: string; match?: string; page?: string }> }) {
  const [{ locale }, sp] = await Promise.all([params, searchParams]);
  if (!isLocale(locale)) notFound();
  await requireAdminPage(locale);
  const dict = await getDictionary(locale);
  const status = isPurchaseStatus(sp.status) ? sp.status : null;
  const match = isMatchStatus(sp.match) ? sp.match : null;
  const q = (sp.q ?? "").slice(0, 200);
  const page = clampPage(sp.page);
  const paged = await listPurchases({ q, status, match, page });
  const a = dict.admin;
  const qs = new URLSearchParams();
  if (status) qs.set("status", status);
  if (match) qs.set("match", match);
  if (q) qs.set("q", q);
  const name = (en: string | null, ar: string | null, slug: string) => (locale === "ar" && ar ? ar : en) || slug;
  const matchLabel: Record<string, string> = { click: a.purchases.matchClick, email: a.purchases.matchEmail, manual: a.purchases.matchManual, unmatched: a.purchases.matchNone };

  return (
    <div className="space-y-6">
      <PageHeader
        title={a.purchases.title}
        sub={a.purchases.sub}
        actions={
          <>
            <Link href={withLocale(locale, "/admin/purchases/import")} className="btn btn-secondary btn-sm">
              <Icon name="upload" size={15} />
              {a.purchases.import}
            </Link>
            <a href={`/api/admin/export/purchases${qs.size ? `?${qs}` : ""}`} className="btn btn-secondary btn-sm" title={a.purchasesUi.exportHint} download>
              <Icon name="download" size={15} />
              {a.ui.export}
            </a>
          </>
        }
      />

      <div className="flex flex-col gap-3 md:flex-row md:flex-wrap md:items-center">
        <FilterSelect param="status" value={status ?? ""} label={a.purchases.license} options={[{ value: "", label: a.purchasesUi.allStatuses }, ...PURCHASE_STATUSES.map((s) => ({ value: s, label: dict.status[s] }))]} />
        <FilterSelect param="match" value={match ?? ""} label={a.purchases.match} options={[{ value: "", label: a.purchasesUi.allMatches }, ...MATCH_STATUSES.map((m) => ({ value: m, label: matchLabel[m] }))]} />
        <div className="md:ms-auto">
          <SearchBox placeholder={a.purchasesUi.searchPlaceholder} initial={q} />
        </div>
      </div>

      {match === "unmatched" || paged.rows.some((r) => r.matchStatus === "unmatched" && !r.isTest) ? (
        <p className="flex items-start gap-2 rounded-xl border border-warn/30 bg-warn/8 px-4 py-3 text-[13px] text-fg-2">
          <Icon name="warn" size={16} className="mt-0.5 shrink-0 text-warn" />
          {a.purchasesUi.unmatchedHint}
        </p>
      ) : null}

      {paged.rows.length === 0 ? (
        <div className="card">
          <EmptyState icon="cart" title={a.purchases.noOrders} hint={a.ui.noResultsHint} />
        </div>
      ) : (
        <>
          <TableWrap caption={a.purchases.title}>
            <thead>
              <tr>
                <Th>{a.purchases.order}</Th>
                <Th>{a.purchases.provider}</Th>
                <Th>{a.purchases.customer}</Th>
                <Th>{a.purchases.product}</Th>
                <Th num>{a.purchases.amount}</Th>
                <Th>{a.purchases.license}</Th>
                <Th>{a.purchases.match}</Th>
                <Th>{a.purchases.clickId}</Th>
                <Th>{a.purchases.purchasedAt}</Th>
              </tr>
            </thead>
            <tbody>
              {paged.rows.map((o) => (
                <tr key={o.id} data-warn={o.matchStatus === "unmatched" && !o.isTest}>
                  <Td label={a.purchases.order}>
                    <Link href={withLocale(locale, `/admin/purchases/${o.id}`)} className="font-mono text-[13px] text-brand-200 hover:text-brand-100" dir="ltr">
                      {o.externalOrderId}
                    </Link>
                    {o.isTest ? <span className="badge badge-muted ms-2">{a.ui.test}</span> : null}
                  </Td>
                  <Td label={a.purchases.provider}><span className="text-fg-2">{o.provider}</span></Td>
                  <Td label={a.purchases.customer}>
                    {o.userId ? (
                      <div className="min-w-0">
                        <p className="truncate font-medium text-fg">{o.userName}</p>
                        <p className="truncate text-[12px] text-fg-3" dir="ltr">
                          {o.userEmail}
                        </p>
                      </div>
                    ) : (
                      <span className="text-fg-3" dir="ltr">
                        {maskEmail(o.email) ?? "—"}
                      </span>
                    )}
                  </Td>
                  <Td label={a.purchases.product}>{name(o.addinNameEn, o.addinNameAr, o.addinSlug)}</Td>
                  <Td label={a.purchases.amount} num>{o.amount ? fmtCurrency(locale, Number(o.amount), o.currency ?? "USD") : "—"}</Td>
                  <Td label={a.purchases.license}><StatusBadge dict={dict} kind="purchase" value={o.status} /></Td>
                  <Td label={a.purchases.match}><StatusBadge dict={dict} kind="match" value={o.matchStatus} /></Td>
                  <Td label={a.purchases.clickId}>{o.clickId ? <span className="code" dir="ltr">{o.clickId.slice(0, 14)}…</span> : <span className="text-fg-4">—</span>}</Td>
                  <Td label={a.purchases.purchasedAt}><span className="tnum text-fg-3">{fmtDateTime(locale, o.purchasedAt)}</span></Td>
                </tr>
              ))}
            </tbody>
          </TableWrap>
          <Pagination paged={paged} basePath={withLocale(locale, "/admin/purchases")} params={{ status: status ?? undefined, match: match ?? undefined, q: q || undefined }} locale={locale} dict={dict} />
        </>
      )}
    </div>
  );
}
