import Link from "next/link";
import type { Locale } from "@/i18n/config";
import { withLocale } from "@/i18n/config";
import type { Dictionary } from "@/i18n/dictionaries/en";
import type { SiteSettings } from "@/lib/settings";
import { Magnetic } from "@/components/motion/Magnetic";
import { Reveal } from "@/components/motion/Reveal";
import { Icon, type IconName } from "@/components/site/Icons";
import { HeroVisual } from "./HeroVisual";

export function Hero({ locale, dict, settings }: { locale: Locale; dict: Dictionary; settings: SiteSettings }) {
  const custom = locale === "ar" ? settings.brand.heroTitleAr : settings.brand.heroTitleEn;
  const customDesc = locale === "ar" ? settings.brand.heroDescAr : settings.brand.heroDescEn;
  // A custom hero title may be one line or "line one | line two"
  const [t1, t2] = custom.trim() ? splitTitle(custom, dict) : [dict.home.heroTitle1, dict.home.heroTitle2];
  const desc = customDesc.trim() || dict.home.heroDesc;

  const trust: { label: string; icon: IconName }[] = [
    { label: dict.home.trust1, icon: "cube" },
    { label: dict.home.trust2, icon: "doc" },
    { label: dict.home.trust3, icon: "shield" },
    { label: dict.home.trust4, icon: "wrench" },
  ];

  return (
    <section className="relative overflow-hidden pb-10 pt-8 sm:pt-14 lg:pb-20 lg:pt-20" aria-labelledby="hero-title">
      <div className="container-x grid items-center gap-12 grid-cols-1 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)] lg:gap-10">
        <Reveal stagger className="relative z-[1] max-w-2xl">
          <p className="eyebrow">{dict.home.heroEyebrow}</p>
          <h1 id="hero-title" className="h-display mt-5 text-[clamp(38px,7vw,74px)]">
            <span className="block text-fg">{t1}</span>
            <span className="gradient-text block pb-1">{t2}</span>
          </h1>
          <p className="lead mt-6 max-w-xl">{desc}</p>

          <div className="mt-9 flex flex-wrap items-center gap-3">
            <Magnetic>
              <Link href={withLocale(locale, "/addins")} className="btn btn-primary btn-lg">
                <span className="sheen" aria-hidden="true" />
                {dict.home.ctaPrimary}
                <Icon name="arrow" size={18} className="rtl:-scale-x-100" />
              </Link>
            </Magnetic>
            <Link href={withLocale(locale, "/about")} className="btn btn-secondary btn-lg">
              {dict.home.ctaSecondary}
            </Link>
          </div>

          <ul className="mt-10 grid grid-cols-2 gap-x-6 gap-y-3 text-[13.5px] text-fg-2 sm:flex sm:flex-wrap sm:gap-x-7" aria-label={dict.home.heroEyebrow}>
            {trust.map((t) => (
              <li key={t.label} className="inline-flex items-center gap-2">
                <span className="grid h-7 w-7 shrink-0 place-items-center rounded-lg bg-brand-500/12 text-brand-300 ring-1 ring-brand-400/20">
                  <Icon name={t.icon} size={14} />
                </span>
                {t.label}
              </li>
            ))}
          </ul>
        </Reveal>

        <Reveal immediate delay={0.15} y={40} className="relative lg:ps-4">
          <HeroVisual alt={dict.home.heroImageAlt} />
        </Reveal>
      </div>
    </section>
  );
}

function splitTitle(raw: string, dict: Dictionary): [string, string] {
  const parts = raw.split("|").map((s) => s.trim()).filter(Boolean);
  if (parts.length >= 2) return [parts[0], parts.slice(1).join(" ")];
  const words = parts[0].split(/\s+/);
  if (words.length < 3) return [parts[0], dict.home.heroTitle2];
  const mid = Math.ceil(words.length / 2);
  return [words.slice(0, mid).join(" "), words.slice(mid).join(" ")];
}
