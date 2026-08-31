import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAdminPage } from "@/lib/auth/guard";
import { isLocale, withLocale } from "@/i18n/config";
import { getDictionary } from "@/i18n";
import { PageHeader } from "@/components/admin/PageHeader";
import { ImportForm } from "@/components/admin/ImportForm";
import { DirIcon } from "@/components/site/Icons";

export default async function ImportPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  await requireAdminPage(locale);
  const dict = await getDictionary(locale);
  return (
    <div>
      <PageHeader
        eyebrow={dict.admin.purchases.title}
        title={dict.admin.purchases.importTitle}
        sub={dict.admin.purchases.importHint}
        actions={
          <Link href={withLocale(locale, "/admin/purchases")} className="btn btn-ghost btn-sm">
            <DirIcon name="arrow" size={15} className="rotate-180" />
            {dict.admin.purchasesUi.backToList}
          </Link>
        }
      />
      <ImportForm />
    </div>
  );
}
