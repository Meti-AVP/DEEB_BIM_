import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAdminPage } from "@/lib/auth/guard";
import { fmtNumber, isLocale, withLocale } from "@/i18n/config";
import { getDictionary } from "@/i18n";
import { clampPage, isMessageStatus, listMessages, messageCounts } from "@/lib/data/admin";
import type { MessageStatus } from "@/db/schema";
import { PageHeader } from "@/components/admin/PageHeader";
import { Pagination } from "@/components/admin/Pagination";
import { EmptyState } from "@/components/admin/EmptyState";
import { MessageItem } from "@/components/admin/MessageItem";

export default async function MessagesPage({ params, searchParams }: { params: Promise<{ locale: string }>; searchParams: Promise<{ status?: string; page?: string }> }) {
  const [{ locale }, sp] = await Promise.all([params, searchParams]);
  if (!isLocale(locale)) notFound();
  await requireAdminPage(locale);
  const dict = await getDictionary(locale);
  const status: MessageStatus = isMessageStatus(sp.status) ? sp.status : "new";
  const page = clampPage(sp.page);
  const [paged, counts] = await Promise.all([listMessages({ status, page }), messageCounts()]);
  const a = dict.admin;
  const tabs: { key: MessageStatus; label: string }[] = [
    { key: "new", label: a.messages.new },
    { key: "read", label: a.messages.read },
    { key: "archived", label: a.messages.archived },
  ];
  return (
    <div className="space-y-6">
      <PageHeader title={a.messages.title} sub={a.messages.sub} />
      {/* these navigate (server-rendered filter), so they are links with aria-current — not ARIA tabs */}
      <nav className="segmented" aria-label={dict.common.status}>
        {tabs.map((t) => (
          <Link key={t.key} href={withLocale(locale, `/admin/messages${t.key !== "new" ? `?status=${t.key}` : ""}`)} aria-current={status === t.key ? "true" : undefined} className="gap-2">
            {t.label}
            <span className="rounded-full bg-brand-500/15 px-1.5 text-[11px] tnum">{fmtNumber(locale, counts[t.key])}</span>
          </Link>
        ))}
      </nav>
      {paged.rows.length === 0 ? (
        <div className="card">
          <EmptyState icon="inbox" title={a.messages.empty} />
        </div>
      ) : (
        <>
          <ul className="space-y-3">
            {paged.rows.map((m) => (
              <MessageItem key={m.id} m={{ id: m.id, name: m.name, email: m.email, subject: m.subject, body: m.body, addinSlug: m.addinSlug, status: m.status, createdAt: m.createdAt.toISOString() }} />
            ))}
          </ul>
          <Pagination paged={paged} basePath={withLocale(locale, "/admin/messages")} params={{ status: status !== "new" ? status : undefined }} locale={locale} dict={dict} />
        </>
      )}
    </div>
  );
}
