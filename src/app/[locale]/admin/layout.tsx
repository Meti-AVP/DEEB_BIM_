import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import "@/components/admin/admin.css";
import { isLocale, withLocale } from "@/i18n/config";
import { getDictionary } from "@/i18n";
import { getCurrentUser } from "@/lib/auth/session";
import { navCounts } from "@/lib/data/admin";
import { AdminShell } from "@/components/admin/AdminShell";
import { Icon } from "@/components/site/Icons";

export const metadata: Metadata = { robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

export default async function AdminLayout({ children, params }: { children: React.ReactNode; params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const user = await getCurrentUser();
  if (!user) redirect(withLocale(locale, `/signin?returnTo=${encodeURIComponent(withLocale(locale, "/admin"))}`));
  const dict = await getDictionary(locale);

  if (user.role !== "admin") {
    return (
      <div className="container-x section">
        <div className="card mx-auto max-w-lg p-8 text-center sm:p-10" role="alert">
          <span className="mx-auto grid h-14 w-14 place-items-center rounded-2xl border border-danger/30 bg-danger/10 text-danger">
            <Icon name="shield" size={26} />
          </span>
          <h1 className="h-display mt-6 text-3xl">{dict.admin.shell.forbiddenTitle}</h1>
          <p className="mt-3 text-fg-2">{dict.admin.common.unauthorized}</p>
          <p className="mt-2 text-sm text-fg-3">{dict.admin.shell.forbiddenHint}</p>
          <Link href={withLocale(locale, "/")} className="btn btn-primary mt-8">
            {dict.admin.shell.goHome}
          </Link>
        </div>
      </div>
    );
  }

  const counts = await navCounts();
  return (
    <AdminShell user={{ name: user.name, email: user.email }} counts={counts}>
      {children}
    </AdminShell>
  );
}
