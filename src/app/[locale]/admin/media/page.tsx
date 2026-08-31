import { notFound } from "next/navigation";
import { requireAdminPage } from "@/lib/auth/guard";
import { fmtNumber, isLocale } from "@/i18n/config";
import { getDictionary, tpl } from "@/i18n";
import { listMedia } from "@/lib/data/admin";
import { PageHeader } from "@/components/admin/PageHeader";
import { MediaGrid } from "@/components/admin/MediaGrid";

export default async function MediaPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  await requireAdminPage(locale);
  const [dict, items] = await Promise.all([getDictionary(locale), listMedia()]);
  return (
    <div>
      <PageHeader title={dict.admin.media.title} sub={dict.admin.media.sub} actions={<span className="badge badge-muted">{tpl(dict.admin.media.count, { count: fmtNumber(locale, items.length) })}</span>} />
      <MediaGrid items={items.map((m) => ({ id: m.id, url: m.url, pathname: m.pathname, contentType: m.contentType, size: m.size, alt: m.alt, createdAt: m.createdAt.toISOString() }))} blobConfigured={!!process.env.BLOB_READ_WRITE_TOKEN} />
    </div>
  );
}
