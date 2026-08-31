import { notFound } from "next/navigation";
import { requireAdminPage } from "@/lib/auth/guard";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { users } from "@/db/schema";
import { fmtDateTime, isLocale, withLocale } from "@/i18n/config";
import { getDictionary } from "@/i18n";
import { getCurrentUser } from "@/lib/auth/session";
import { clampPage, listAdmins, listAudit } from "@/lib/data/admin";
import { PageHeader, SectionCard } from "@/components/admin/PageHeader";
import { Pagination } from "@/components/admin/Pagination";
import { EmptyState } from "@/components/admin/EmptyState";
import { StatusBadge } from "@/components/admin/StatusBadge";
import { TableWrap, Td, Th } from "@/components/admin/DataTable";
import { DemoteButton, PasswordForm, ProfileForm, PromoteForm } from "@/components/admin/SettingsForms";
import { Icon } from "@/components/site/Icons";

function compactMeta(meta: Record<string, unknown> | null): string {
  if (!meta) return "";
  return Object.entries(meta)
    .filter(([, v]) => v !== null && v !== undefined && v !== "")
    .map(([k, v]) => `${k}=${typeof v === "object" ? JSON.stringify(v) : String(v)}`)
    .join(" · ")
    .slice(0, 160);
}

export default async function SettingsPage({ params, searchParams }: { params: Promise<{ locale: string }>; searchParams: Promise<{ page?: string }> }) {
  const [{ locale }, sp, me] = await Promise.all([params, searchParams, getCurrentUser()]);
  if (!isLocale(locale) || !me) notFound();
  await requireAdminPage(locale);
  const page = clampPage(sp.page);
  const [dict, admins, audit, profile] = await Promise.all([
    getDictionary(locale),
    listAdmins(),
    listAudit({ page }),
    db.select({ company: users.company, discipline: users.discipline }).from(users).where(eq(users.id, me.id)).limit(1),
  ]);
  const a = dict.admin;
  const su = a.settingsUi;
  const retention = [
    [su.r_events, su.r_events_p],
    [su.r_visitors, su.r_visitors_p],
    [su.r_clicks, su.r_clicks_p],
    [su.r_purchases, su.r_purchases_p],
    [su.r_messages, su.r_messages_p],
    [su.r_audit, su.r_audit_p],
    [su.r_webhooks, su.r_webhooks_p],
  ];

  return (
    <div className="space-y-6">
      <PageHeader title={a.settings.title} sub={a.settings.sub} />

      <div className="grid gap-6 xl:grid-cols-2">
        <SectionCard id="profile" title={su.profile}>
          <ProfileForm user={{ name: me.name, email: me.email, company: profile[0]?.company ?? null, discipline: profile[0]?.discipline ?? null }} />
        </SectionCard>
        <SectionCard id="password" title={a.settings.changePassword}>
          <PasswordForm />
        </SectionCard>
      </div>

      <SectionCard id="admins" title={a.settings.admins}>
        <ul className="mb-6 divide-y divide-[var(--line-1)]">
          {admins.map((u) => (
            <li key={u.id} className="flex flex-wrap items-center gap-3 py-3">
              <span className="grid h-9 w-9 place-items-center rounded-full bg-brand-500/15 font-display text-sm font-bold text-brand-200" aria-hidden="true">
                {u.name.trim().charAt(0).toUpperCase()}
              </span>
              <div className="min-w-0 flex-1">
                <p className="font-medium text-fg">
                  {u.name}
                  {u.id === me.id ? <span className="badge badge-cyan ms-2">{a.ui.you}</span> : null}
                </p>
                <p className="text-[12.5px] text-fg-3 [overflow-wrap:anywhere]" dir="ltr">
                  {u.email}
                </p>
              </div>
              <p className="text-[12px] text-fg-3 tnum">
                {su.since} {fmtDateTime(locale, u.createdAt)}
                {u.lastLoginAt ? ` · ${su.lastSignIn} ${fmtDateTime(locale, u.lastLoginAt)}` : ""}
              </p>
              <DemoteButton email={u.email} disabled={u.id === me.id} />
            </li>
          ))}
        </ul>
        <PromoteForm />
      </SectionCard>

      <div className="grid gap-6 xl:grid-cols-2">
        <SectionCard id="retention" title={a.settings.retention} sub={su.retentionNote}>
          <TableWrap caption={a.settings.retention}>
            <thead>
              <tr>
                <Th>{su.retentionItem}</Th>
                <Th>{su.retentionPeriod}</Th>
              </tr>
            </thead>
            <tbody>
              {retention.map(([item, period]) => (
                <tr key={item}>
                  <Td label={su.retentionItem}>{item}</Td>
                  <Td label={su.retentionPeriod}><span className="text-fg-2">{period}</span></Td>
                </tr>
              ))}
            </tbody>
          </TableWrap>
        </SectionCard>
        <SectionCard id="exports" title={a.settings.exports} sub={su.exportHint}>
          <div className="flex flex-wrap gap-2">
            <a href="/api/admin/export/people?segment=all" className="btn btn-secondary btn-sm" download>
              <Icon name="download" size={15} />
              {su.exportPeople}
            </a>
            <a href="/api/admin/export/purchases" className="btn btn-secondary btn-sm" download>
              <Icon name="download" size={15} />
              {su.exportPurchases}
            </a>
          </div>
        </SectionCard>
      </div>

      <SectionCard id="audit" title={a.settings.audit}>
        {audit.rows.length === 0 ? (
          <EmptyState icon="doc" title={a.settings.empty} compact />
        ) : (
          <>
            <TableWrap caption={a.settings.audit}>
              <thead>
                <tr>
                  <Th>{a.settings.when}</Th>
                  <Th>{a.settings.actor}</Th>
                  <Th>{a.settings.action}</Th>
                  <Th>{a.settings.target}</Th>
                  <Th>{a.settings.outcome}</Th>
                  <Th>{su.meta}</Th>
                </tr>
              </thead>
              <tbody>
                {audit.rows.map((e) => (
                  <tr key={e.id}>
                    <Td label={a.settings.when}><span className="tnum text-fg-3">{fmtDateTime(locale, e.createdAt)}</span></Td>
                    <Td label={a.settings.actor}><span dir="ltr">{e.actorEmail ?? "—"}</span></Td>
                    <Td label={a.settings.action}><span className="code">{e.action}</span></Td>
                    <Td label={a.settings.target}><span className="font-mono text-[12px] text-fg-3" dir="ltr">{e.target ? (e.target.length > 18 ? `${e.target.slice(0, 8)}…` : e.target) : "—"}</span></Td>
                    <Td label={a.settings.outcome}><StatusBadge dict={dict} kind="outcome" value={e.outcome} /></Td>
                    <Td label={su.meta}><span className="block max-w-[min(360px,100%)] min-w-0 truncate text-[12px] text-fg-3" dir="ltr" title={compactMeta(e.meta)}>{compactMeta(e.meta) || "—"}</span></Td>
                  </tr>
                ))}
              </tbody>
            </TableWrap>
            <Pagination paged={audit} basePath={withLocale(locale, "/admin/settings")} params={{}} locale={locale} dict={dict} />
          </>
        )}
      </SectionCard>
    </div>
  );
}
