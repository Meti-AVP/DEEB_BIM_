import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAdminPage } from "@/lib/auth/guard";
import { isLocale, withLocale } from "@/i18n/config";
import { getDictionary } from "@/i18n";
import { getAddinById, getCategories } from "@/lib/data/addins";
import { deleteProduct, setPublished } from "@/lib/actions/admin/products";
import { PageHeader } from "@/components/admin/PageHeader";
import { ProductForm } from "@/components/admin/ProductForm";
import { ActionForm } from "@/components/admin/ActionForm";
import { StatusBadge } from "@/components/admin/StatusBadge";
import { DirIcon, Icon } from "@/components/site/Icons";
import { toFormValues } from "../../form-data";

export default async function EditProductPage({ params, searchParams }: { params: Promise<{ locale: string; id: string }>; searchParams: Promise<{ blocked?: string; created?: string }> }) {
  const [{ locale, id }, sp] = await Promise.all([params, searchParams]);
  if (!isLocale(locale)) notFound();
  await requireAdminPage(locale);
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const [dict, product, cats] = await Promise.all([getDictionary(locale), getAddinById(id), getCategories()]);
  if (!product) notFound();
  const categories = cats.map((c) => ({ slug: c.slug, nameEn: c.nameEn, nameAr: c.nameAr }));
  const blocked = sp.blocked ? sp.blocked.split(",").filter(Boolean) : undefined;
  const a = dict.admin;
  return (
    <div>
      <PageHeader
        eyebrow={a.products.title}
        title={locale === "ar" && product.nameAr ? product.nameAr : product.nameEn}
        sub={a.products.editTitle}
        actions={
          <>
            <StatusBadge dict={dict} kind="product" value={product.status} className="me-1" />
            <ActionForm action={setPublished} fields={{ id: product.id, publish: product.status !== "published" }} buttonClassName={product.status === "published" ? "btn btn-ghost btn-sm" : "btn btn-secondary btn-sm"} title={a.productForm.publishedToggleHint}>
              <Icon name={product.status === "published" ? "eye" : "bolt"} size={15} />
              {product.status === "published" ? a.products.unpublish : a.products.publish}
            </ActionForm>
            <ActionForm action={deleteProduct} fields={{ id: product.id, locale, redirect: "list" }} confirm buttonClassName="btn btn-ghost btn-sm text-danger" title={a.productForm.confirmDeleteHint}>
              <Icon name="trash" size={15} />
              {dict.common.delete}
            </ActionForm>
            <Link href={withLocale(locale, "/admin/products")} className="btn btn-ghost btn-sm">
              <DirIcon name="arrow" size={15} className="rotate-180" />
              {dict.common.back}
            </Link>
          </>
        }
      />
      {sp.created ? (
        <p role="status" className="mb-5 flex items-center gap-2 rounded-xl border border-success/30 bg-success/10 px-4 py-3 text-sm text-success">
          <Icon name="check" size={16} />
          {a.products.created}
        </p>
      ) : null}
      <ProductForm
        mode="edit"
        initial={toFormValues(product)}
        meta={{ id: product.id, status: product.status, updatedAt: product.updatedAt.toISOString(), publishedAt: product.publishedAt?.toISOString() ?? null }}
        categories={categories}
        initialBlocked={blocked}
      />
    </div>
  );
}
