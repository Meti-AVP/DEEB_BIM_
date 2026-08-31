import { notFound } from "next/navigation";
import { requireAdminPage } from "@/lib/auth/guard";
import { isLocale } from "@/i18n/config";
import { getDictionary } from "@/i18n";
import { getSiteSettings } from "@/lib/settings";
import { PageHeader } from "@/components/admin/PageHeader";
import { SiteForm } from "@/components/admin/SiteForm";

export default async function SitePage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  await requireAdminPage(locale);
  const [dict, settings] = await Promise.all([getDictionary(locale), getSiteSettings()]);
  return (
    <div>
      <PageHeader title={dict.admin.site.title} sub={dict.admin.site.sub} />
      <SiteForm settings={settings} />
    </div>
  );
}
