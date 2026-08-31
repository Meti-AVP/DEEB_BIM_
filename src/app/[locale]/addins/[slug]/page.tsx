import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { fmtDate, isLocale, withLocale, type Locale } from "@/i18n/config";
import { getDictionary } from "@/i18n";
import { getCurrentUser } from "@/lib/auth/session";
import { getPublishedAddinBySlug, getRelatedAddins } from "@/lib/data/addins";
import { getSiteSettings } from "@/lib/settings";
import { renderMarkdown, siteUrl } from "@/lib/utils";
import { Reveal } from "@/components/motion/Reveal";
import { Icon } from "@/components/site/Icons";
import { LogoMark } from "@/components/site/Logo";
import { Tracker } from "@/components/site/Tracker";
import { AddinCard, releaseBadge } from "@/components/site/catalog/AddinCard";
import { isOptimizableImage } from "@/components/site/catalog/imageSrc";
import { Breadcrumb } from "@/components/site/product/Breadcrumb";
import { DemoVideo } from "@/components/site/product/DemoVideo";
import { Gallery } from "@/components/site/product/Gallery";
import {
  MobilePurchaseBar,
  PurchasePanel,
  purchaseHref,
} from "@/components/site/product/PurchasePanel";
import { SectionNav, type NavItem } from "@/components/site/product/SectionNav";
import { parseVideo } from "@/components/site/product/video";

type Props = {
  params: Promise<{ locale: string; slug: string }>;
  searchParams?: Promise<Record<string, string | string[] | undefined>>;
};

const SLUG_RE = /^[a-z0-9-]{1,80}$/;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale, slug } = await params;
  const l: Locale = isLocale(locale) ? locale : "en";
  if (!SLUG_RE.test(slug)) return {};
  const addin = await getPublishedAddinBySlug(l, slug);
  if (!addin) return {};
  const base = siteUrl();
  const cover = addin.coverImage
    ? addin.coverImage.startsWith("/")
      ? `${base}${addin.coverImage}`
      : addin.coverImage
    : `${base}/brand/og-default.jpg`;
  const path = `/addins/${slug}`;
  return {
    title: addin.seoTitle,
    description: addin.seoDescription,
    alternates: {
      canonical: `/${l}${path}`,
      languages: {
        en: `/en${path}`,
        ar: `/ar${path}`,
        "x-default": `/en${path}`,
      },
    },
    openGraph: {
      type: "website",
      title: addin.seoTitle,
      description: addin.seoDescription,
      url: `${base}/${l}${path}`,
      locale: l === "ar" ? "ar_EG" : "en_US",
      images: [{ url: cover, alt: addin.coverAlt }],
    },
    twitter: {
      card: "summary_large_image",
      title: addin.seoTitle,
      description: addin.seoDescription,
      images: [cover],
    },
  };
}

export default async function ProductPage({ params, searchParams }: Props) {
  const sp = (await searchParams) ?? {};
  const purchaseRaw = Array.isArray(sp.purchase) ? sp.purchase[0] : sp.purchase;
  const purchaseReason =
    purchaseRaw === "unavailable" || purchaseRaw === "busy" ? purchaseRaw : null;
  const { locale, slug } = await params;
  if (!isLocale(locale) || !SLUG_RE.test(slug)) notFound();

  const [dict, settings, addin, user] = await Promise.all([
    getDictionary(locale),
    getSiteSettings(),
    getPublishedAddinBySlug(locale, slug),
    getCurrentUser().catch(() => null),
  ]);
  if (!addin) notFound();
  const related = await getRelatedAddins(locale, addin, 3);

  const rel = releaseBadge(addin.releaseStatus, dict);
  const video = addin.videoUrl ? parseVideo(addin.videoUrl) : null;
  const hasMedia = addin.gallery.length > 0 || !!video;
  const base = siteUrl();
  const coverAbs = addin.coverImage
    ? addin.coverImage.startsWith("/")
      ? `${base}${addin.coverImage}`
      : addin.coverImage
    : undefined;

  const sections: NavItem[] = [
    { id: "overview", label: dict.product.overview },
    ...(addin.features.length
      ? [{ id: "features", label: dict.product.features }]
      : []),
    ...(addin.workflow.length
      ? [{ id: "workflow", label: dict.product.workflow }]
      : []),
    ...(addin.compatibility.length
      ? [{ id: "compatibility", label: dict.product.compatibility }]
      : []),
    ...(hasMedia ? [{ id: "media", label: dict.product.media }] : []),
    ...(addin.faqs.length ? [{ id: "faq", label: dict.product.faq }] : []),
    ...(addin.limitations
      ? [{ id: "limitations", label: dict.product.limitations }]
      : []),
  ];

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "SoftwareApplication",
    name: addin.name,
    description: addin.seoDescription,
    applicationCategory: "BusinessApplication",
    operatingSystem: "Windows",
    softwareVersion: addin.version,
    url: `${base}/${locale}/addins/${addin.slug}`,
    ...(coverAbs ? { image: coverAbs } : {}),
    ...(addin.hasStoreUrl
      ? {
          offers: {
            "@type": "Offer",
            url: `${base}${purchaseHref(addin.slug, locale)}`,
          },
        }
      : {}),
    author: {
      "@type": "Person",
      name:
        locale === "ar" && settings.about.founderNameAr
          ? settings.about.founderNameAr
          : settings.about.founderName,
    },
  };

  const purchaseProps = { locale, dict, addin, settings, signedIn: !!user };
  const purchaseNotice = purchaseReason ? (
    <div
      role="status"
      aria-live="polite"
      className="mb-4 flex items-start gap-3 rounded-xl border border-warn/30 bg-warn/10 px-4 py-3 text-sm text-warn"
    >
      <Icon name="info" size={16} className="mt-0.5 shrink-0" />
      <p>
        {purchaseReason === "busy"
          ? dict.product.purchaseNoticeBusy
          : dict.product.purchaseNoticeUnavailable}
      </p>
    </div>
  ) : null;

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }}
      />
      <Tracker addinSlug={addin.slug} />

      <article className="pt-8 sm:pt-12">
        <div className="container-x">
          <Breadcrumb
            label={dict.product.breadcrumbAria}
            items={[
              { href: withLocale(locale, "/"), label: dict.common.home },
              {
                href: withLocale(locale, "/addins"),
                label: dict.common.addins,
              },
              { label: addin.name },
            ]}
          />

          {/* header */}
          <Reveal stagger className="mt-8 max-w-3xl">
            <div className="flex flex-wrap items-center gap-2">
              <Link
                href={withLocale(
                  locale,
                  `/addins?category=${encodeURIComponent(addin.categorySlug)}`,
                )}
                className="badge hover:border-brand-400/40"
              >
                {addin.categoryName}
              </Link>
              {addin.featured ? (
                <span className="badge badge-ember">
                  {dict.common.featured}
                </span>
              ) : null}
            </div>
            <h1 className="h-display mt-4 text-[clamp(34px,5.5vw,62px)]">
              <span className="gradient-text">{addin.name}</span>
            </h1>
            <p className="lead mt-4">{addin.summary}</p>
            <ul
              className="mt-5 flex flex-wrap items-center gap-2 text-[13px]"
              aria-label={dict.common.status}
            >
              <li className="badge badge-cyan tnum" dir="ltr">
                {dict.product.versionLabel} {addin.version}
              </li>
              <li className={rel.className}>
                <span className="dot" />
                {rel.label}
              </li>
              <li className="badge badge-muted">
                <Icon name="clock" size={12} />
                {dict.product.lastUpdated}: {fmtDate(locale, addin.updatedAt)}
              </li>
            </ul>
          </Reveal>

          {/* cover */}
          <Reveal immediate delay={0.1} y={36} className="mt-10">
            <div className="card relative overflow-hidden p-1.5 shadow-[var(--shadow-pop)]">
              <div className="relative aspect-[16/9] w-full overflow-hidden rounded-[calc(var(--radius-lg)-6px)] bg-surface-1 sm:aspect-[2.1/1]">
                {addin.coverImage ? (
                  <Image
                    src={addin.coverImage}
                    alt={addin.coverAlt}
                    fill
                    priority
                    sizes="(max-width: 1200px) 100vw, 1200px"
                    className="object-cover"
                    unoptimized={!isOptimizableImage(addin.coverImage)}
                  />
                ) : (
                  <div className="iso-grid grid h-full w-full place-items-center">
                    <LogoMark size={140} className="opacity-40" />
                  </div>
                )}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 bg-[radial-gradient(90%_90%_at_50%_40%,transparent_55%,rgba(12,14,20,0.85)_100%)]"
                />
              </div>
            </div>
          </Reveal>

          {/* body */}
          <div className="mt-12 grid grid-cols-1 gap-10 lg:grid-cols-[minmax(0,2fr)_minmax(320px,1fr)] lg:gap-12">
            <div className="min-w-0">
              <div className="sticky top-[var(--header-h)] z-20 -mx-4 hidden bg-surface-0/85 px-4 py-2 backdrop-blur-md md:block md:mx-0 md:rounded-xl md:px-2">
                <SectionNav items={sections} label={dict.common.onThisPage} />
              </div>

              <Section id="overview" title={dict.product.overview}>
                <div
                  className="prose-dark"
                  dangerouslySetInnerHTML={{
                    __html: renderMarkdown(addin.description),
                  }}
                />
              </Section>

              {addin.features.length ? (
                <Section
                  id="features"
                  title={dict.product.features}
                  sub={dict.product.featuresSub}
                >
                  <Reveal stagger as="ul" className="grid gap-3 sm:grid-cols-2">
                    {addin.features.map((f) => (
                      <li key={f} className="card flex items-start gap-3 p-4">
                        <span className="mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-full bg-success/15 text-success">
                          <Icon name="check" size={13} strokeWidth={2.4} />
                        </span>
                        <span className="text-[14.5px] leading-relaxed text-fg-2">
                          {f}
                        </span>
                      </li>
                    ))}
                  </Reveal>
                </Section>
              ) : null}

              {addin.workflow.length ? (
                <Section
                  id="workflow"
                  title={dict.product.workflow}
                  sub={dict.product.workflowSub}
                >
                  <div className="relative">
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute start-[26px] top-4 bottom-4 w-px bg-gradient-to-b from-brand-400/60 via-brand-400/30 to-transparent"
                    />
                    <Reveal
                      stagger
                      as="ol"
                      className="relative flex flex-col gap-6 ps-2"
                    >
                      {addin.workflow.map((w, i) => (
                        <li key={w} className="relative flex gap-4">
                          <span className="relative z-[1] grid h-9 w-9 shrink-0 place-items-center rounded-xl border border-brand-400/30 bg-surface-2 text-[13px] font-bold text-brand-300 tnum shadow-[var(--shadow-glow)]">
                            {i + 1}
                          </span>
                          <p className="pt-1.5 text-[15px] leading-relaxed text-fg-2">
                            {w}
                          </p>
                        </li>
                      ))}
                    </Reveal>
                  </div>
                </Section>
              ) : null}

              {addin.compatibility.length ? (
                <Section
                  id="compatibility"
                  title={dict.product.compatibility}
                  sub={dict.product.compatSub}
                >
                  <ul className="flex flex-wrap gap-2">
                    {addin.compatibility.map((c) => (
                      <li
                        key={c}
                        className="inline-flex items-center gap-2 rounded-xl border border-cyan-400/25 bg-cyan-500/8 px-3.5 py-2 text-[13.5px] font-medium text-cyan-300"
                      >
                        <Icon name="cpu" size={15} />
                        <span dir="auto">{c}</span>
                      </li>
                    ))}
                  </ul>
                </Section>
              ) : null}

              {hasMedia ? (
                <Section
                  id="media"
                  title={dict.product.media}
                  sub={dict.product.mediaSub}
                >
                  <div className="flex flex-col gap-6">
                    {video ? (
                      <DemoVideo
                        video={video}
                        title={`${addin.name} — ${dict.product.watchDemo}`}
                      />
                    ) : null}
                    {addin.gallery.length ? (
                      <Gallery items={addin.gallery} name={addin.name} />
                    ) : null}
                  </div>
                </Section>
              ) : null}

              {addin.faqs.length ? (
                <Section
                  id="faq"
                  title={dict.product.faq}
                  sub={dict.product.faqSub}
                >
                  <div className="flex flex-col gap-3">
                    {addin.faqs.map((f, i) => (
                      <details
                        key={`${f.q}-${i}`}
                        className="card group p-0 open:border-[var(--line-2)]"
                      >
                        <summary className="flex cursor-pointer list-none items-center justify-between gap-4 px-5 py-4 text-[15px] font-semibold text-fg [&::-webkit-details-marker]:hidden">
                          {f.q}
                          <Icon
                            name="chevron"
                            size={18}
                            className="shrink-0 text-fg-3 transition-transform duration-300 group-open:rotate-180"
                          />
                        </summary>
                        <div className="px-5 pb-5 text-[14.5px] leading-relaxed text-fg-2">
                          {f.a}
                        </div>
                      </details>
                    ))}
                  </div>
                </Section>
              ) : null}

              {addin.limitations ? (
                <Section id="limitations" title={dict.product.limitations}>
                  <div className="card border-warn/25 bg-warn/5 p-5">
                    <div className="flex items-start gap-3">
                      <Icon
                        name="info"
                        size={18}
                        className="mt-0.5 shrink-0 text-warn"
                      />
                      <div
                        className="prose-dark text-[14.5px]"
                        dangerouslySetInnerHTML={{
                          __html: renderMarkdown(addin.limitations),
                        }}
                      />
                    </div>
                  </div>
                </Section>
              ) : null}
            </div>

            <div className="hidden lg:block">
              <div className="sticky top-[calc(var(--header-h)+24px)] scroll-mt-[calc(var(--header-h)+16px)]" id="buy">
                {purchaseNotice}
                <PurchasePanel {...purchaseProps} />
              </div>
            </div>
            <div className="lg:hidden scroll-mt-[calc(var(--header-h)+16px)]" id="buy-mobile">
              {purchaseNotice}
              <PurchasePanel {...purchaseProps} />
            </div>
          </div>
        </div>

        {related.length ? (
          <section className="section pb-0" aria-labelledby="related-title">
            <div className="container-x">
              <div className="divider mb-14" />
              <Reveal className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
                <div>
                  <p className="eyebrow">{dict.common.addins}</p>
                  <h2 id="related-title" className="h-section mt-3">
                    {dict.product.related}
                  </h2>
                  <p className="lead mt-2">{dict.product.relatedSub}</p>
                </div>
                <Link
                  href={withLocale(locale, "/addins")}
                  className="btn btn-secondary self-start sm:self-auto"
                >
                  {dict.common.backToCatalog}
                  <Icon name="arrow" size={16} className="rtl:-scale-x-100" />
                </Link>
              </Reveal>
              <Reveal
                stagger
                className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3"
              >
                {related.map((r) => (
                  <AddinCard key={r.id} addin={r} locale={locale} dict={dict} />
                ))}
              </Reveal>
            </div>
          </section>
        ) : null}
        <div className="h-10 lg:h-24" />
        <MobilePurchaseBar {...purchaseProps} />
      </article>
    </>
  );
}

function Section({
  id,
  title,
  sub,
  children,
}: {
  id: string;
  title: string;
  sub?: string;
  children: React.ReactNode;
}) {
  return (
    <section
      id={id}
      className="scroll-mt-[calc(var(--header-h)+64px)] py-10 first-of-type:pt-6"
      aria-labelledby={`${id}-title`}
    >
      <Reveal>
        <h2
          id={`${id}-title`}
          className="font-display text-[26px] font-bold leading-tight sm:text-[30px]"
        >
          {title}
        </h2>
        {sub ? <p className="mt-1.5 text-[14px] text-fg-3">{sub}</p> : null}
      </Reveal>
      <div className="mt-6">{children}</div>
    </section>
  );
}
