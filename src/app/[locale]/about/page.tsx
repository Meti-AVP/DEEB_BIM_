import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { isLocale, withLocale, type Locale } from "@/i18n/config";
import { getDictionary, tpl } from "@/i18n";
import { getSiteSettings } from "@/lib/settings";
import { renderMarkdown, siteUrl } from "@/lib/utils";
import { Reveal } from "@/components/motion/Reveal";
import { Icon, type IconName } from "@/components/site/Icons";
import { LogoMark } from "@/components/site/Logo";
import { isOptimizableImage } from "@/components/site/catalog/imageSrc";

type Props = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  const l: Locale = isLocale(locale) ? locale : "en";
  const [dict, settings] = await Promise.all([getDictionary(l), getSiteSettings()]);
  const name = l === "ar" && settings.about.founderNameAr ? settings.about.founderNameAr : settings.about.founderName;
  const bio = l === "ar" && settings.about.bioAr ? settings.about.bioAr : settings.about.bioEn;
  return {
    title: `${dict.about.title} — ${name}`,
    description: bio.slice(0, 160),
    alternates: { canonical: `/${l}/about`, languages: { en: "/en/about", ar: "/ar/about", "x-default": "/en/about" } },
  };
}

export default async function AboutPage({ params }: Props) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const [dict, settings] = await Promise.all([getDictionary(locale), getSiteSettings()]);
  const a = settings.about;
  const ar = locale === "ar";
  const name = ar && a.founderNameAr ? a.founderNameAr : a.founderName;
  const title = ar && a.founderTitleAr ? a.founderTitleAr : a.founderTitleEn;
  const bio = ar && a.bioAr ? a.bioAr : a.bioEn;
  const story = ar && a.storyAr ? a.storyAr : a.storyEn;
  const focus = ar && a.focusAr.length ? a.focusAr : a.focusEn;

  const links: { key: string; href: string; icon: IconName; label: string }[] = [
    { key: "linkedin", href: settings.links.linkedin, icon: "linkedin", label: dict.about.linkLinkedin },
    { key: "youtube", href: settings.links.youtube, icon: "youtube", label: dict.about.linkYoutube },
    { key: "github", href: settings.links.github, icon: "github", label: dict.about.linkGithub },
    { key: "website", href: settings.links.website, icon: "globe", label: dict.about.linkWebsite },
    { key: "whatsapp", href: settings.links.whatsapp, icon: "whatsapp", label: dict.about.linkWhatsapp },
    { key: "email", href: settings.links.email ? `mailto:${settings.links.email}` : "", icon: "mail", label: dict.about.linkEmail },
  ].filter((l) => l.href);

  const base = siteUrl();
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Person",
    name,
    jobTitle: title,
    description: bio,
    url: `${base}/${locale}/about`,
    ...(a.photoUrl ? { image: a.photoUrl } : {}),
    worksFor: { "@type": "Organization", name: dict.meta.siteName, url: `${base}/${locale}` },
    ...(links.length ? { sameAs: links.filter((l) => l.key !== "email").map((l) => l.href) } : {}),
  };

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />

      <section className="pt-10 sm:pt-16" aria-labelledby="about-title">
        <div className="container-x grid items-center gap-10 grid-cols-1 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,0.9fr)] lg:gap-16">
          <Reveal stagger>
            <p className="eyebrow">{dict.about.eyebrow}</p>
            <h1 id="about-title" className="h-display mt-4 text-[clamp(38px,6.5vw,72px)]">
              <span className="gradient-text">{name}</span>
            </h1>
            <p className="mt-3 text-[15px] font-medium text-cyan-300/90">{title}</p>
            <p className="lead mt-6 max-w-xl">{bio}</p>
            <div className="mt-6 flex flex-wrap items-center gap-3">
              {a.buildingSince ? (
                <span className="badge badge-muted h-8 px-3.5 text-[12.5px]">
                  <Icon name="clock" size={13} />
                  {tpl(dict.about.since, { year: a.buildingSince })}
                </span>
              ) : null}
            </div>
            {links.length ? (
              <div className="mt-8">
                <p className="text-[12px] font-semibold uppercase tracking-[0.08em] text-fg-3 rtl:tracking-normal rtl:normal-case">{dict.about.links}</p>
                <div className="mt-3 flex flex-wrap gap-2">
                  {links.map((l) => (
                    <a key={l.key} href={l.href} target={l.key === "email" ? undefined : "_blank"} rel="noopener noreferrer" className="btn btn-secondary btn-sm" aria-label={l.label}>
                      <Icon name={l.icon} size={16} />
                      {l.label}
                    </a>
                  ))}
                </div>
              </div>
            ) : null}
          </Reveal>

          <Reveal delay={0.15} y={40}>
            <div className="card relative mx-auto aspect-[4/5] w-full max-w-md overflow-hidden p-1.5 shadow-[var(--shadow-pop)]">
              <div className="relative h-full w-full overflow-hidden rounded-[calc(var(--radius-lg)-6px)] bg-surface-2">
                {a.photoUrl ? (
                  <Image src={a.photoUrl} alt={tpl(dict.about.photoAlt, { name })} fill priority sizes="(max-width: 1024px) 90vw, 440px" className="object-cover" unoptimized={!isOptimizableImage(a.photoUrl)} />
                ) : (
                  <div className="iso-grid grid h-full w-full place-items-center">
                    <LogoMark size={200} className="drop-shadow-[0_0_40px_rgba(255, 90, 42,0.4)]" />
                  </div>
                )}
                <div aria-hidden="true" className="pointer-events-none absolute inset-0 bg-gradient-to-t from-surface-1/80 via-transparent to-transparent" />
              </div>
            </div>
          </Reveal>
        </div>
      </section>

      <section className="section" aria-labelledby="story-title">
        <div className="container-x grid gap-12 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)] lg:gap-16">
          <Reveal>
            <p className="eyebrow">{dict.about.title}</p>
            <h2 id="story-title" className="h-section mt-3">
              {dict.about.storyTitle}
            </h2>
            <div className="prose-dark mt-6 text-[16px]" dangerouslySetInnerHTML={{ __html: renderMarkdown(story) }} />
          </Reveal>

          <div className="flex flex-col gap-6">
            {focus.length ? (
              <Reveal className="card p-6">
                <h3 className="font-display text-[20px] font-bold">{dict.about.focusTitle}</h3>
                <ul className="mt-4 flex flex-wrap gap-2">
                  {focus.map((f) => (
                    <li key={f} className="inline-flex items-center gap-2 rounded-xl border border-brand-400/25 bg-brand-500/10 px-3.5 py-2 text-[13.5px] font-medium text-brand-100">
                      <Icon name="bolt" size={14} className="text-brand-300" />
                      {f}
                    </li>
                  ))}
                </ul>
              </Reveal>
            ) : null}

            <Reveal className="card relative overflow-hidden border-brand-400/30 p-6">
              <div aria-hidden="true" className="pointer-events-none absolute inset-0 bg-[radial-gradient(80%_60%_at_100%_0%,rgba(255, 90, 42,0.25),transparent_70%)]" />
              <div className="relative flex items-start gap-3">
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-brand-500/15 text-brand-300">
                  <Icon name="shield" size={18} />
                </span>
                <div>
                  <h3 className="font-display text-[20px] font-bold">{dict.about.ownershipTitle}</h3>
                  <p className="mt-2 text-[14.5px] leading-relaxed text-fg-2">{dict.about.ownership}</p>
                </div>
              </div>
            </Reveal>
          </div>
        </div>
      </section>

      <section className="section pt-0" aria-labelledby="contact-title">
        <div className="container-x">
          <Reveal className="card flex flex-col items-start gap-6 p-8 sm:flex-row sm:items-center sm:justify-between sm:p-10">
            <div className="max-w-xl">
              <h2 id="contact-title" className="font-display text-[26px] font-bold sm:text-[30px]">
                {dict.about.contactTitle}
              </h2>
              <p className="mt-2 text-[15px] leading-relaxed text-fg-2">{dict.about.contactBody}</p>
            </div>
            <Link href={withLocale(locale, "/contact")} className="btn btn-primary btn-lg shrink-0">
              <span className="sheen" aria-hidden="true" />
              {dict.about.contactCta}
              <Icon name="arrow" size={18} className="rtl:-scale-x-100" />
            </Link>
          </Reveal>
        </div>
      </section>
    </>
  );
}
