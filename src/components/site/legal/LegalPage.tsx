import Link from "next/link";
import { fmtDate, withLocale, type Locale } from "@/i18n/config";
import type { Dictionary } from "@/i18n/dictionaries/en";
import type { LegalDoc } from "@/lib/legal";
import { Reveal } from "@/components/motion/Reveal";
import { Icon } from "@/components/site/Icons";
import { SectionNav } from "@/components/site/product/SectionNav";

export function LegalPage({ locale, dict, doc, intro }: { locale: Locale; dict: Dictionary; doc: LegalDoc; intro: string }) {
  const updated = safeDate(doc.updatedAt);
  return (
    <section className="pt-10 pb-20 sm:pt-16" aria-labelledby="legal-title">
      <div className="container-x">
        <Reveal stagger className="max-w-3xl">
          <p className="eyebrow">{dict.footer.legal}</p>
          <h1 id="legal-title" className="h-display mt-4 text-[clamp(34px,5.5vw,60px)]">
            <span className="gradient-text">{doc.title}</span>
          </h1>
          <p className="lead mt-4">{intro}</p>
          {updated ? (
            <p className="mt-4 inline-flex items-center gap-2 text-[13px] text-fg-3">
              <Icon name="clock" size={14} />
              {dict.legal.lastUpdated}:{" "}
              <time dateTime={doc.updatedAt} className="tnum">
                {fmtDate(locale, updated)}
              </time>
            </p>
          ) : null}
        </Reveal>

        <div className="mt-12 grid gap-10 lg:grid-cols-[minmax(0,1fr)_260px] lg:gap-16">
          <Reveal>
            <div className="prose-dark legal-prose max-w-3xl text-[15.5px] [&_h2]:scroll-mt-[calc(var(--header-h)+24px)] [&_h2]:border-t [&_h2]:border-[var(--line-1)] [&_h2]:pt-8 [&_h2:first-child]:border-t-0 [&_h2:first-child]:pt-0" dangerouslySetInnerHTML={{ __html: doc.html }} />
            <div className="card mt-12 flex flex-col items-start gap-4 p-6 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-[15px] font-medium">{dict.legal.questions}</p>
              <Link href={withLocale(locale, "/contact")} className="btn btn-secondary btn-sm shrink-0">
                <Icon name="mail" size={16} />
                {dict.legal.contactCta}
              </Link>
            </div>
          </Reveal>

          {doc.toc.length ? (
            <aside className="hidden lg:block">
              <div className="sticky top-[calc(var(--header-h)+24px)]">
                <p className="mb-3 text-[12px] font-semibold uppercase tracking-[0.08em] text-fg-3 rtl:tracking-normal rtl:normal-case">{dict.common.onThisPage}</p>
                <SectionNav items={doc.toc} label={dict.common.onThisPage} orientation="column" />
              </div>
            </aside>
          ) : null}
        </div>
      </div>
    </section>
  );
}

function safeDate(s: string): Date | null {
  const d = new Date(s);
  return Number.isNaN(d.getTime()) ? null : d;
}
