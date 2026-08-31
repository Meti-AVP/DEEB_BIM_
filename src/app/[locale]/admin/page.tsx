import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAdminPage } from "@/lib/auth/guard";
import { fmtCurrency, fmtDateTime, fmtNumber, isLocale, withLocale } from "@/i18n/config";
import { getDictionary, tpl } from "@/i18n";
import { getCurrentUser } from "@/lib/auth/session";
import { delta, funnel, granularityFor, health, isRangeKey, previousRange, rangeFromKey, recentActivity, timeseries, topProducts, type ActivityType } from "@/lib/data/analytics";
import { recentPurchases } from "@/lib/data/admin";
import { PageHeader, SectionCard } from "@/components/admin/PageHeader";
import { KpiTile } from "@/components/admin/KpiTile";
import { RangeSelect } from "@/components/admin/RangeSelect";
import { TrafficChart } from "@/components/admin/TrafficChart";
import { FunnelBars } from "@/components/admin/Funnel";
import { StatusBadge } from "@/components/admin/StatusBadge";
import { EmptyState } from "@/components/admin/EmptyState";
import { TableWrap, Td, Th } from "@/components/admin/DataTable";
import { Icon, DirIcon, type IconName } from "@/components/site/Icons";
import { Reveal } from "@/components/motion/Reveal";
import { maskEmail } from "@/lib/data/analytics";
import { cn } from "@/lib/utils";

const ACTIVITY_ICON: Record<ActivityType, IconName> = { signup: "user", signin: "shield", purchase_click: "cart", purchase_confirmed: "check", contact_submitted: "mail" };

export default async function AdminOverview({ params, searchParams }: { params: Promise<{ locale: string }>; searchParams: Promise<{ range?: string }> }) {
  const [{ locale }, sp, user] = await Promise.all([params, searchParams, getCurrentUser()]);
  if (!isLocale(locale)) notFound();
  await requireAdminPage(locale);
  const dict = await getDictionary(locale);
  const rangeKey = isRangeKey(sp.range) ? sp.range : "30d";
  const range = rangeFromKey(rangeKey);
  const prev = previousRange(range);
  const granularity = granularityFor(range);

  const [cur, before, series, top, orders, activity, sys] = await Promise.all([
    funnel(range),
    prev ? funnel(prev) : Promise.resolve(null),
    timeseries(range, granularity),
    topProducts(range, 8),
    recentPurchases(8),
    recentActivity(10),
    health(),
  ]);

  const a = dict.admin;
  const kpis = [
    { label: a.kpi.visitors, icon: "users" as IconName, accent: "brand" as const, d: delta(cur.visitors, before?.visitors ?? null), fmt: (n: number) => fmtNumber(locale, n) },
    { label: a.kpi.users, icon: "user" as IconName, accent: "brand" as const, d: delta(cur.registered, before?.registered ?? null), fmt: (n: number) => fmtNumber(locale, n) },
    { label: a.kpi.clickers, icon: "cart" as IconName, accent: "cyan" as const, d: delta(cur.clickers, before?.clickers ?? null), fmt: (n: number) => fmtNumber(locale, n) },
    { label: a.kpi.buyers, icon: "check" as IconName, accent: "green" as const, d: delta(cur.buyers, before?.buyers ?? null), fmt: (n: number) => fmtNumber(locale, n) },
    { label: a.kpi.revenue, icon: "dollar" as IconName, accent: "green" as const, d: delta(cur.revenueTotal, before?.revenueTotal ?? null), fmt: (n: number) => fmtCurrency(locale, n, cur.revenueCurrency) },
    { label: a.kpi.conversion, icon: "activity" as IconName, accent: "cyan" as const, d: delta(cur.rates.visitorToBuyer, before?.rates.visitorToBuyer ?? null), fmt: (n: number) => `${fmtNumber(locale, n)}%` },
  ];
  const name = (en: string | null, ar: string | null) => (locale === "ar" && ar ? ar : en) || "—";

  return (
    <div className="space-y-6">
      <PageHeader title={a.nav.overview} sub={user ? tpl(a.welcome, { name: user.name }) : undefined} actions={<RangeSelect value={rangeKey} />} />

      {/* KPIs */}
      <Reveal stagger className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-6">
        {kpis.map((k) => (
          <KpiTile key={k.label} label={k.label} icon={k.icon} accent={k.accent} value={k.fmt(k.d.value)} delta={k.d.delta} deltaLabel={a.ui.previous} noPrevLabel={prev ? a.ui.noPrevious : a.range.all} />
        ))}
      </Reveal>
      {cur.revenue.length > 1 ? (
        <p className="-mt-2 text-[12.5px] text-fg-3">
          {a.kpi.revenue}: {cur.revenue.map((r) => fmtCurrency(locale, r.amount, r.currency)).join(" · ")}
        </p>
      ) : null}

      {/* chart + activity */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <SectionCard id="traffic" title={a.overview.traffic} sub={`${a.chart.visitors} · ${a.chart.views} · ${a.chart.clicks} · ${a.chart.confirmed}`}>
          <TrafficChart data={series} granularity={granularity} />
        </SectionCard>
        <SectionCard id="activity" title={a.overview.recentActivity}>
          {activity.length === 0 ? (
            <EmptyState icon="activity" title={a.activity.empty} compact />
          ) : (
            <ol className="divide-y divide-[var(--line-1)]">
              {activity.map((ev) => (
                <li key={ev.id} className="flex items-start gap-3 py-3 first:pt-0 last:pb-0">
                  <span className={cn("mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-full border", ev.type === "purchase_confirmed" ? "border-success/30 bg-success/10 text-success" : ev.type === "purchase_click" ? "border-cyan-400/30 bg-cyan-400/10 text-cyan-300" : "border-brand-400/25 bg-brand-500/10 text-brand-300")}>
                    <Icon name={ACTIVITY_ICON[ev.type]} size={15} />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-[14px] font-medium text-fg">{a.activity[ev.type]}</p>
                    <p className="truncate text-[12.5px] text-fg-3">
                      {[ev.email ?? a.ui.anonymous, name(ev.addinNameEn, ev.addinNameAr) !== "—" ? name(ev.addinNameEn, ev.addinNameAr) : null, ev.orderId].filter(Boolean).join(" · ")}
                    </p>
                  </div>
                  <time className="shrink-0 text-[12px] text-fg-3 tnum" dateTime={ev.createdAt.toISOString()}>
                    {fmtDateTime(locale, ev.createdAt)}
                  </time>
                </li>
              ))}
            </ol>
          )}
        </SectionCard>
      </div>

      {/* funnel + top products */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
        <SectionCard id="funnel" title={a.overview.funnel} sub={tpl(a.peopleUi.windowNotice, { days: cur.attributionWindowDays })}>
          <FunnelBars funnel={cur} dict={dict} locale={locale} />
        </SectionCard>
        <SectionCard id="top" title={a.overview.topProducts} actions={<Link href={withLocale(locale, "/admin/products")} className="btn btn-ghost btn-sm">{a.ui.viewAll}<DirIcon name="arrow" size={14} /></Link>}>
          {top.length === 0 ? (
            <EmptyState icon="cube" title={a.overview.noData} compact />
          ) : (
            <TableWrap caption={a.overview.topProducts}>
              <thead>
                <tr>
                  <Th>{a.purchases.product}</Th>
                  <Th num>{a.people.views}</Th>
                  <Th num>{a.peopleUi.clicks}</Th>
                  <Th num>CTR</Th>
                  <Th num>{a.purchases.order}</Th>
                  <Th num>{a.purchases.amount}</Th>
                </tr>
              </thead>
              <tbody>
                {top.map((p) => (
                  <tr key={p.id}>
                    <Td label={a.purchases.product}>
                      <Link href={withLocale(locale, `/admin/products/${p.id}/edit`)} className="font-medium text-fg hover:text-brand-300">
                        {name(p.nameEn, p.nameAr)}
                      </Link>
                      {p.status === "draft" ? <span className="badge badge-muted ms-2">{dict.common.draft}</span> : null}
                    </Td>
                    <Td label={a.people.views} num>{fmtNumber(locale, p.views)}</Td>
                    <Td label={a.peopleUi.clicks} num>{fmtNumber(locale, p.clicks)}</Td>
                    <Td label="CTR" num>{fmtNumber(locale, p.ctr)}%</Td>
                    <Td label={a.purchases.order} num>{fmtNumber(locale, p.orders)}</Td>
                    <Td label={a.purchases.amount} num>{p.revenue ? fmtCurrency(locale, p.revenue, p.currency) : "—"}</Td>
                  </tr>
                ))}
              </tbody>
            </TableWrap>
          )}
        </SectionCard>
      </div>

      {/* orders + health */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <SectionCard id="orders" title={a.overview.recentOrders} actions={<Link href={withLocale(locale, "/admin/purchases")} className="btn btn-ghost btn-sm">{a.ui.viewAll}<DirIcon name="arrow" size={14} /></Link>}>
          {orders.length === 0 ? (
            <EmptyState icon="cart" title={a.purchases.noOrders} compact />
          ) : (
            <TableWrap caption={a.overview.recentOrders}>
              <thead>
                <tr>
                  <Th>{a.purchases.order}</Th>
                  <Th>{a.purchases.customer}</Th>
                  <Th>{a.purchases.product}</Th>
                  <Th num>{a.purchases.amount}</Th>
                  <Th>{a.purchases.license}</Th>
                  <Th>{a.purchases.match}</Th>
                  <Th>{a.purchases.purchasedAt}</Th>
                </tr>
              </thead>
              <tbody>
                {orders.map((o) => (
                  <tr key={o.id} data-warn={o.matchStatus === "unmatched" && !o.isTest}>
                    <Td label={a.purchases.order}>
                      <Link href={withLocale(locale, `/admin/purchases/${o.id}`)} className="font-mono text-[13px] text-brand-200 hover:text-brand-100" dir="ltr">
                        {o.externalOrderId}
                      </Link>
                      {o.isTest ? <span className="badge badge-muted ms-2">{a.ui.test}</span> : null}
                    </Td>
                    <Td label={a.purchases.customer}><span dir="ltr">{o.userName ?? maskEmail(o.email) ?? "—"}</span></Td>
                    <Td label={a.purchases.product}>{name(o.addinNameEn, o.addinNameAr) === "—" ? o.addinSlug : name(o.addinNameEn, o.addinNameAr)}</Td>
                    <Td label={a.purchases.amount} num>{o.amount ? fmtCurrency(locale, Number(o.amount), o.currency ?? "USD") : "—"}</Td>
                    <Td label={a.purchases.license}><StatusBadge dict={dict} kind="purchase" value={o.status} /></Td>
                    <Td label={a.purchases.match}><StatusBadge dict={dict} kind="match" value={o.matchStatus} /></Td>
                    <Td label={a.purchases.purchasedAt}><span className="tnum text-fg-3">{fmtDateTime(locale, o.purchasedAt)}</span></Td>
                  </tr>
                ))}
              </tbody>
            </TableWrap>
          )}
        </SectionCard>

        <SectionCard id="health" title={a.overview.health} actions={<Link href={withLocale(locale, "/admin/integration")} className="btn btn-ghost btn-sm">{a.nav.integration}<DirIcon name="arrow" size={14} /></Link>}>
          <ul className="divide-y divide-[var(--line-1)] text-[14px]">
            <HealthRow label={a.health.db} ok={sys.dbOk} value={sys.dbOk ? a.health.dbOk : a.health.dbFail} />
            <HealthRow label={a.health.lastWebhook} ok={!!sys.lastAcceptedWebhookAt} neutral={!sys.lastAcceptedWebhookAt} value={sys.lastAcceptedWebhookAt ? fmtDateTime(locale, sys.lastAcceptedWebhookAt) : a.ui.never} />
            <HealthRow label={a.health.failures30} ok={sys.webhookFailures30d === 0} value={fmtNumber(locale, sys.webhookFailures30d)} />
            <HealthRow label={a.health.unmatched} ok={sys.unmatchedOrders === 0} value={fmtNumber(locale, sys.unmatchedOrders)} href={sys.unmatchedOrders ? withLocale(locale, "/admin/purchases?match=unmatched") : undefined} />
            <HealthRow label={a.health.missingUrl} ok={sys.productsMissingUrl === 0} value={fmtNumber(locale, sys.productsMissingUrl)} href={sys.productsMissingUrl ? withLocale(locale, "/admin/products") : undefined} />
            <HealthRow label={a.health.backup} ok neutral value={a.health.backupText} />
            <li className="py-3">
              <p className="mb-2 text-fg-3">{a.health.secrets}</p>
              <div className="flex flex-wrap gap-1.5">
                {[
                  [a.health.secretDeeb, sys.secrets.deebWebhook],
                  [a.health.secretLemon, sys.secrets.lemonWebhook],
                  [a.health.secretBlob, sys.secrets.blob],
                  [a.health.secretResend, sys.secrets.resend],
                ].map(([label, ok]) => (
                  <span key={String(label)} className={cn("badge", ok ? "badge-success" : "badge-warn")}>
                    <span className="dot" aria-hidden="true" />
                    {label}
                  </span>
                ))}
              </div>
            </li>
          </ul>
        </SectionCard>
      </div>

      {/* definitions */}
      <details className="card group p-5 sm:p-6">
        <summary className="flex cursor-pointer list-none items-center justify-between gap-3 font-display text-base font-bold text-fg">
          <span className="flex items-center gap-2">
            <Icon name="info" size={18} className="text-brand-300" />
            {a.definitions.title}
          </span>
          <Icon name="chevron" size={18} className="text-fg-3 transition-transform group-open:rotate-180" />
        </summary>
        <ol className="mt-4 list-decimal space-y-2 ps-5 text-[14px] leading-relaxed text-fg-2">
          {[a.definitions.d1, a.definitions.d2, a.definitions.d3, a.definitions.d4, a.definitions.d5, a.definitions.d6].map((d) => (
            <li key={d}>{d}</li>
          ))}
        </ol>
      </details>
    </div>
  );
}

function HealthRow({ label, value, ok, neutral, href }: { label: string; value: string; ok: boolean; neutral?: boolean; href?: string }) {
  const tone = neutral ? "text-fg-2" : ok ? "text-success" : "text-warn";
  const inner = (
    <>
      <span className="text-fg-3">{label}</span>
      <span className={cn("flex items-center gap-2 font-medium tnum", tone)}>
        {!neutral ? <span className="dot" aria-hidden="true" /> : null}
        {value}
        {href ? <DirIcon name="chevron-right" size={14} className="text-fg-4" /> : null}
      </span>
    </>
  );
  return <li className="py-3">{href ? <Link href={href} className="flex items-center justify-between gap-3 hover:text-fg">{inner}</Link> : <div className="flex items-center justify-between gap-3">{inner}</div>}</li>;
}
