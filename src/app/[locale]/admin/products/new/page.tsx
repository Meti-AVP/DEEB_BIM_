import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAdminPage } from "@/lib/auth/guard";
import { isLocale, withLocale } from "@/i18n/config";
import { getDictionary } from "@/i18n";
import { getCategories } from "@/lib/data/addins";
import { PageHeader } from "@/components/admin/PageHeader";
import { ProductForm } from "@/components/admin/ProductForm";
import { DirIcon } from "@/components/site/Icons";
import { emptyProduct } from "../form-data";

export default async function NewProductPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  await requireAdminPage(locale);
  const [dict, cats] = await Promise.all([getDictionary(locale), getCategories()]);
  const categories = cats.map((c) => ({ slug: c.slug, nameEn: c.nameEn, nameAr: c.nameAr }));
  return (
    <div>
      <PageHeader
        eyebrow={dict.admin.products.title}
        title={dict.admin.products.newTitle}
        actions={
          <Link href={withLocale(locale, "/admin/products")} className="btn btn-ghost btn-sm">
            <DirIcon name="arrow" size={15} className="rotate-180" />
            {dict.common.back}
          </Link>
        }
      />
      <ProductForm mode="create" initial={emptyProduct(categories[0]?.slug ?? "")} categories={categories} />
    </div>
  );
}
