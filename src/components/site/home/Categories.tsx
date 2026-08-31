import Link from "next/link";
import type { Category } from "@/db/schema";
import type { Locale } from "@/i18n/config";
import { withLocale } from "@/i18n/config";
import type { Dictionary } from "@/i18n/dictionaries/en";
import { Reveal } from "@/components/motion/Reveal";
import { Icon, type IconName } from "@/components/site/Icons";

const ICONS: Record<string, IconName> = {
  link: "link",
  fan: "fan",
  sparkles: "sparkles",
  tag: "tag",
  cube: "cube",
  layers: "layers",
  cpu: "cpu",
  bolt: "bolt",
  doc: "doc",
  building: "building",
};

export function categoryIcon(name: string | null | undefined): IconName {
  return (name && ICONS[name]) || "cube";
}

export function Categories({ locale, dict, categories }: { locale: Locale; dict: Dictionary; categories: Category[] }) {
  if (!categories.length) return null;
  return (
    <section className="section pt-0" aria-labelledby="categories-title">
      <div className="container-x">
        <Reveal className="max-w-xl">
          <p className="eyebrow">{dict.home.categoriesEyebrow}</p>
          <h2 id="categories-title" className="h-section mt-3">
            {dict.home.categoriesTitle}
          </h2>
          <p className="lead mt-3">{dict.home.categoriesSub}</p>
        </Reveal>

        <Reveal stagger className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {categories.map((c) => {
            const name = locale === "ar" && c.nameAr ? c.nameAr : c.nameEn;
            const desc = locale === "ar" && c.descriptionAr ? c.descriptionAr : c.descriptionEn;
            return (
              <Link
                key={c.id}
                href={withLocale(locale, `/addins?category=${encodeURIComponent(c.slug)}`)}
                className="card card-hover card-sheen group flex min-h-[200px] flex-col p-6"
              >
                <span className="grid h-12 w-12 place-items-center rounded-xl bg-brand-500/12 text-brand-300 ring-1 ring-brand-400/25 shadow-[var(--shadow-glow)] transition-colors group-hover:bg-brand-500/20">
                  <Icon name={categoryIcon(c.icon)} size={22} />
                </span>
                <h3 className="mt-5 font-display text-[21px] font-bold leading-tight">{name}</h3>
                {desc ? <p className="mt-2 text-[14px] leading-relaxed text-fg-2">{desc}</p> : null}
                <span className="mt-auto inline-flex items-center gap-1.5 pt-5 text-[13px] font-semibold text-brand-300">
                  {dict.home.categoryCta}
                  <Icon name="arrow" size={15} className="transition-transform duration-300 group-hover:translate-x-1 rtl:-scale-x-100 rtl:group-hover:-translate-x-1" />
                </span>
              </Link>
            );
          })}
        </Reveal>
      </div>
    </section>
  );
}
