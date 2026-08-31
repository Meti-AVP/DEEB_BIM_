import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAdminPage } from "@/lib/auth/guard";
import { fmtDateTime, fmtNumber, isLocale, withLocale } from "@/i18n/config";
import { getDictionary } from "@/i18n";
import { health } from "@/lib/data/analytics";
import { listAllAddins } from "@/lib/data/addins";
import { siteUrl } from "@/lib/utils";
import { PageHeader, SectionCard } from "@/components/admin/PageHeader";
import { CopyButton } from "@/components/admin/CopyButton";
import { TestOrderForm } from "@/components/admin/TestOrderForm";
import { TableWrap, Td, Th } from "@/components/admin/DataTable";
import { Icon } from "@/components/site/Icons";
import { cn } from "@/lib/utils";

const CONTRACT: { field: string; type: string; required: boolean; key: string }[] = [
  { field: "order_id", type: "string", required: true, key: "f_order_id" },
  { field: "external_platform", type: "string", required: true, key: "f_external_platform" },
  { field: "addin_slug", type: "string", required: true, key: "f_addin_slug" },
  { field: "license_status", type: "string", required: true, key: "f_license_status" },
  { field: "purchased_at", type: "ISO-8601", required: true, key: "f_purchased_at" },
  { field: "email", type: "string | null", required: false, key: "f_email" },
  { field: "click_id", type: "string | null", required: false, key: "f_click_id" },
  { field: "amount", type: "number | string", required: false, key: "f_amount" },
  { field: "currency", type: "ISO 4217", required: false, key: "f_currency" },
  { field: "event_id", type: "string", required: false, key: "f_event_id" },
  { field: "is_test", type: "boolean", required: false, key: "f_is_test" },
];

export default async function IntegrationPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  await requireAdminPage(locale);
  const [dict, sys, addins] = await Promise.all([getDictionary(locale), health(), listAllAddins()]);
  const a = dict.admin;
  const iu = a.integrationUi;
  const base = siteUrl();
  // Presence booleans only — never expose values. Provider order mirrors src/lib/email.ts (Resend first, then SMTP).
  const emailProvider = process.env.RESEND_API_KEY ? "resend" : process.env.SMTP_HOST || process.env.SMTP_USER ? "smtp" : "none";
  const googleConfigured = !!(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET);
  const genericUrl = `${base}/api/webhooks/purchase`;
  const lemonUrl = `${base}/api/webhooks/lemonsqueezy`;
  // shown so the owner can copy the exact callback for whatever domain this deployment runs on
  const googleRedirectUrl = `${base}/api/auth/google/callback`;

  return (
    <div className="space-y-6">
      <PageHeader title={a.integration.title} sub={a.integration.sub} />

      <div className="grid gap-6 xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <SectionCard id="endpoints" title={iu.endpoints} sub={iu.endpointsSub}>
          <div className="space-y-5">
            {[
              { title: iu.generic, hint: iu.genericHint, url: genericUrl, ok: sys.secrets.deebWebhook, env: "DEEB_WEBHOOK_SECRET" },
              { title: iu.lemon, hint: iu.lemonHint, url: lemonUrl, ok: sys.secrets.lemonWebhook, env: "LEMONSQUEEZY_WEBHOOK_SECRET" },
              { title: iu.googleRedirect, hint: iu.googleRedirectHint, url: googleRedirectUrl, ok: googleConfigured, env: "GOOGLE_CLIENT_ID" },
            ].map((e) => (
              <div key={e.env} className="rounded-2xl border border-[var(--line-1)] bg-surface-1/60 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="font-semibold text-fg">{e.title}</h3>
                  <SecretBadge ok={e.ok} yes={a.health.configured} no={a.health.notConfigured} />
                </div>
                <div className="mt-3 flex flex-col gap-2 sm:flex-row sm:items-center">
                  <code className="code flex-1 overflow-x-auto whitespace-nowrap py-2 text-[12.5px]" dir="ltr">
                    {e.url}
                  </code>
                  <CopyButton value={e.url} className="shrink-0" />
                </div>
                <p className="mt-2 text-[12.5px] text-fg-3" dir="ltr">
                  {e.hint}
                </p>
                <p className="mt-1 text-[12.5px] text-fg-3">
                  <span className="code">{e.env}</span> {!e.ok ? <span className="ms-1 text-warn">{a.integration.secretMissing}</span> : null}
                </p>
              </div>
            ))}
          </div>
        </SectionCard>

        <SectionCard id="whhealth" title={iu.health}>
          <dl className="kv">
            <dt>{iu.lastAccepted}</dt>
            <dd className={cn("tnum", sys.lastAcceptedWebhookAt ? "text-success" : "text-fg-3")}>{sys.lastAcceptedWebhookAt ? fmtDateTime(locale, sys.lastAcceptedWebhookAt) : a.ui.never}</dd>
            <dt>{iu.lastRejected}</dt>
            <dd className="tnum">
              {sys.lastRejectedWebhookAt ? (
                <>
                  <span className="text-warn">{fmtDateTime(locale, sys.lastRejectedWebhookAt)}</span>
                  {sys.lastRejectedReason ? <span className="code ms-2 text-[11px]">{sys.lastRejectedReason}</span> : null}
                </>
              ) : (
                <span className="text-fg-3">{a.ui.never}</span>
              )}
            </dd>
            <dt>{a.integration.failures}</dt>
            <dd className={cn("tnum", sys.webhookFailures30d ? "text-warn" : "text-success")}>{fmtNumber(locale, sys.webhookFailures30d)}</dd>
            <dt>{a.integration.unmatched}</dt>
            <dd>
              <Link href={withLocale(locale, "/admin/purchases?match=unmatched")} className={cn("tnum underline-offset-4 hover:underline", sys.unmatchedOrders ? "text-warn" : "text-success")}>
                {fmtNumber(locale, sys.unmatchedOrders)}
              </Link>
            </dd>
            <dt>{a.health.secretBlob}</dt>
            <dd><SecretBadge ok={sys.secrets.blob} yes={a.health.configured} no={a.health.notConfigured} /></dd>
            <dt>{a.integration.emailProvider}</dt>
            <dd>
              <span className={cn("badge", emailProvider === "none" ? "badge-warn" : "badge-success")}>
                <span className="dot" aria-hidden="true" />
                {emailProvider === "resend" ? a.integration.emailResend : emailProvider === "smtp" ? a.integration.emailSmtp : a.integration.emailNone}
              </span>
            </dd>
            <dt>{a.integration.googleSignIn}</dt>
            <dd><SecretBadge ok={googleConfigured} yes={a.health.configured} no={a.health.notConfigured} /></dd>
          </dl>
        </SectionCard>
      </div>

      <SectionCard id="contract" title={a.integration.contract}>
        <TableWrap caption={a.integration.contract}>
          <thead>
            <tr>
              <Th>{iu.field}</Th>
              <Th>{iu.type}</Th>
              <Th>{iu.required}</Th>
              <Th>{iu.description}</Th>
            </tr>
          </thead>
          <tbody>
            {CONTRACT.map((c) => (
              <tr key={c.field}>
                <Td label={iu.field}><span className="code" dir="ltr">{c.field}</span></Td>
                <Td label={iu.type}><span className="text-fg-3" dir="ltr">{c.type}</span></Td>
                <Td label={iu.required}>{c.required ? <span className="badge badge-cyan">{a.ui.yes}</span> : <span className="badge badge-muted">{a.ui.no}</span>}</Td>
                <Td label={iu.description}><span className="text-fg-2">{(iu as Record<string, string>)[c.key]}</span></Td>
              </tr>
            ))}
          </tbody>
        </TableWrap>
      </SectionCard>

      <div className="grid gap-6 xl:grid-cols-2">
        <SectionCard id="guide" title={iu.guideTitle}>
          <ol className="space-y-3">
            {[iu.step1, iu.step2, iu.step3, iu.step4, iu.step5, iu.step6].map((step, i) => (
              <li key={i} className="flex items-start gap-3">
                <span className="mt-0.5 grid h-7 w-7 shrink-0 place-items-center rounded-full border border-brand-400/30 bg-brand-500/15 font-display text-sm font-bold text-brand-200 tnum">{i + 1}</span>
                <span className="min-w-0 text-[14px] leading-relaxed text-fg-2 [overflow-wrap:anywhere]">{step}</span>
              </li>
            ))}
          </ol>
        </SectionCard>
        <SectionCard id="test" title={iu.testTitle} sub={a.integration.test}>
          <TestOrderForm products={addins.map((p) => ({ slug: p.slug, nameEn: p.nameEn, nameAr: p.nameAr }))} />
          <p className="mt-4 flex items-start gap-2 text-[12.5px] text-fg-3">
            <Icon name="info" size={14} className="mt-0.5 shrink-0" />
            POST /api/admin/test-order · {"{ \"addin_slug\": \"…\" }"}
          </p>
        </SectionCard>
      </div>
    </div>
  );
}

function SecretBadge({ ok, yes, no }: { ok: boolean; yes: string; no: string }) {
  return (
    <span className={cn("badge", ok ? "badge-success" : "badge-warn")}>
      <span className="dot" aria-hidden="true" />
      {ok ? yes : no}
    </span>
  );
}
