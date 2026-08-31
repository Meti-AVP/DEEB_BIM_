import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAdminPage } from "@/lib/auth/guard";
import { fmtDate, isLocale, withLocale } from "@/i18n/config";
import { getDictionary } from "@/i18n";
import { getCategories, listAllAddins } from "@/lib/data/addins";
import { deleteProduct, setPublished, toggleFeatured } from "@/lib/actions/admin/products";
import { PageHeader } from "@/components/admin/PageHeader";
import { StatusBadge } from "@/components/admin/StatusBadge";
import { EmptyState } from "@/components/admin/EmptyState";
import { ActionForm } from "@/components/admin/ActionForm";
import { TableWrap, Td, Th } from "@/components/admin/DataTable";
import { Icon } from "@/components/site/Icons";
import { cn } from "@/lib/utils";

export default async function ProductsPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  await requireAdminPage(locale);
  const [dict, items, cats] = await Promise.all([getDictionary(locale), listAllAddins(), getCategories()]);
  const a = dict.admin;
  const catName = (slug: string) => {
    const c = cats.find((x) => x.slug === slug);
    return c ? (locale === "ar" ? c.nameAr : c.nameEn) : slug;
  };
  const newHref = withLocale(locale, "/admin/products/new");

  return (
    <div>
      <PageHeader
        title={a.products.title}
        sub={a.products.sub}
        actions={
          <Link href={newHref} className="btn btn-primary btn-sm">
            <Icon name="plus" size={16} />
            {a.addProduct}
          </Link>
        }
      />
      {items.length === 0 ? (
        <div className="card">
          <EmptyState icon="cube" title={a.products.noProducts} action={<Link href={newHref} className="btn btn-primary btn-sm"><Icon name="plus" size={16} />{a.addProduct}</Link>} />
        </div>
      ) : (
        <TableWrap caption={a.products.title}>
          <thead>
            <tr>
              <Th>{a.products.name}</Th>
              <Th>{a.products.category}</Th>
              <Th>{dict.common.status}</Th>
              <Th>{dict.common.version}</Th>
              <Th>{dict.common.updated}</Th>
              <Th className="text-end">{dict.common.actions}</Th>
            </tr>
          </thead>
          <tbody>
            {items.map((it) => {
              const hasUrl = /^https:\/\//i.test(it.externalUrl ?? "");
              const nm = locale === "ar" && it.nameAr ? it.nameAr : it.nameEn;
              return (
                <tr key={it.id} data-warn={it.status === "published" && !hasUrl}>
                  <Td label={a.products.name}>
                    <div className="flex items-center gap-3">
                      <span className="relative hidden h-12 w-[76px] shrink-0 overflow-hidden rounded-lg border border-[var(--line-1)] bg-surface-1 sm:block">
                        {it.coverImage ? <Image src={it.coverImage} alt="" fill unoptimized sizes="76px" className="object-cover" /> : <span className="grid h-full w-full place-items-center text-fg-4"><Icon name="cube" size={18} /></span>}
                      </span>
                      <div className="min-w-0">
                        <Link href={withLocale(locale, `/admin/products/${it.id}/edit`)} className="flex items-center gap-1.5 font-medium text-fg hover:text-brand-300">
                          {it.featured ? <><Icon name="star" size={14} className="shrink-0 text-ember-400" /><span className="sr-only">{dict.common.featured}</span></> : null}
                          <span className="truncate">{nm}</span>
                        </Link>
                        <p className="truncate font-mono text-[12px] text-fg-3" dir="ltr">
                          /{it.slug}
                        </p>
                      </div>
                    </div>
                  </Td>
                  <Td label={a.products.category}>{catName(it.categorySlug)}</Td>
                  <Td label={dict.common.status}>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <StatusBadge dict={dict} kind="product" value={it.status} />
                      {!hasUrl ? (
                        <span className="badge badge-warn" title={a.products.missingUrlWarning}>
                          <Icon name="warn" size={12} />
                          {a.productForm.missingUrl}
                        </span>
                      ) : null}
                    </div>
                  </Td>
                  <Td label={dict.common.version}><span className="tnum" dir="ltr">v{it.version}</span></Td>
                  <Td label={dict.common.updated}><span className="tnum text-fg-3">{fmtDate(locale, it.updatedAt)}</span></Td>
                  <Td actions>
                    <div className="flex flex-wrap items-center justify-end gap-1">
                      <Link href={withLocale(locale, `/admin/products/${it.id}/edit`)} className="btn btn-ghost btn-sm gap-1.5" aria-label={`${dict.common.edit}: ${nm}`}>
                        <Icon name="wrench" size={15} />
                        <span className="hidden lg:inline">{dict.common.edit}</span>
                      </Link>
                      <ActionForm action={toggleFeatured} fields={{ id: it.id }} buttonClassName={cn("btn btn-ghost btn-sm btn-icon h-10 w-10", it.featured && "text-ember-400")} title={it.featured ? a.productForm.unsetFeatured : a.productForm.setFeatured}>
                        <Icon name="star" size={15} />
                        <span className="sr-only">{it.featured ? a.productForm.unsetFeatured : a.productForm.setFeatured}</span>
                      </ActionForm>
                      <ActionForm action={setPublished} fields={{ id: it.id, publish: it.status !== "published" }} buttonClassName={cn("btn btn-sm", it.status === "published" ? "btn-ghost" : "btn-secondary")}>
                        <Icon name={it.status === "published" ? "eye" : "bolt"} size={15} />
                        {it.status === "published" ? a.products.unpublish : a.products.publish}
                      </ActionForm>
                      <ActionForm action={deleteProduct} fields={{ id: it.id, locale }} confirm buttonClassName="btn btn-ghost btn-sm text-danger" title={a.products.deleteConfirm}>
                        <Icon name="trash" size={15} />
                        <span className="sr-only lg:not-sr-only">{dict.common.delete}</span>
                      </ActionForm>
                    </div>
                  </Td>
                </tr>
              );
            })}
          </tbody>
        </TableWrap>
      )}
    </div>
  );
}
