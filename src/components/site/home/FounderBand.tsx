import Image from "next/image";
import Link from "next/link";
import type { Locale } from "@/i18n/config";
import { withLocale } from "@/i18n/config";
import { tpl } from "@/i18n";
import type { Dictionary } from "@/i18n/dictionaries/en";
import type { SiteSettings } from "@/lib/settings";
import { Reveal } from "@/components/motion/Reveal";
import { Icon } from "@/components/site/Icons";
import { LogoMark } from "@/components/site/Logo";

export function FounderBand({ locale, dict, settings }: { locale: Locale; dict: Dictionary; settings: SiteSettings }) {
  const a = settings.about;
  const name = locale === "ar" && a.founderNameAr ? a.founderNameAr : a.founderName;
  const title = locale === "ar" && a.founderTitleAr ? a.founderTitleAr : a.founderTitleEn;
  const bio = (locale === "ar" && a.bioAr ? a.bioAr : a.bioEn) || dict.home.founderBody;

  return (
    <section className="section pt-0" aria-labelledby="founder-title">
      <div className="container-x">
        <Reveal className="card overflow-hidden">
          <div className="grid md:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]">
            <div className="relative min-h-[280px] overflow-hidden bg-surface-2 md:min-h-[420px]">
              {a.photoUrl ? (
                <Image src={a.photoUrl} alt={tpl(dict.about.photoAlt, { name })} fill sizes="(max-width: 768px) 100vw, 40vw" className="object-cover" />
              ) : (
                <div className="iso-grid absolute inset-0 grid place-items-center">
                  <LogoMark size={180} className="drop-shadow-[0_0_30px_rgba(255, 90, 42,0.35)]" />
                </div>
              )}
              <div aria-hidden="true" className="pointer-events-none absolute inset-0 bg-gradient-to-t from-surface-1/80 via-transparent to-transparent md:bg-gradient-to-r md:from-transparent md:to-surface-1/70 rtl:md:bg-gradient-to-l" />
            </div>
            <div className="flex flex-col justify-center p-7 sm:p-10 lg:p-14">
              <p className="eyebrow">{dict.home.founderEyebrow}</p>
              <h2 id="founder-title" className="h-section mt-3">
                {dict.home.founderTitle}
              </h2>
              <p className="mt-2 text-[14px] font-medium text-cyan-300/90">{title}</p>
              <p className="lead mt-5">{bio}</p>
              <div className="mt-8">
                <Link href={withLocale(locale, "/about")} className="btn btn-secondary">
                  {dict.home.founderCta}
                  <Icon name="arrow" size={16} className="rtl:-scale-x-100" />
                </Link>
              </div>
            </div>
          </div>
        </Reveal>
      </div>
    </section>
  );
}
