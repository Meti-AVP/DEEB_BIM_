import Link from "next/link";
import type { Locale } from "@/i18n/config";
import { withLocale } from "@/i18n/config";
import type { Dictionary } from "@/i18n/dictionaries/en";
import { Magnetic } from "@/components/motion/Magnetic";
import { Reveal } from "@/components/motion/Reveal";
import { Icon } from "@/components/site/Icons";

/** The single ember accent on the home page. */
export function CtaBand({ locale, dict }: { locale: Locale; dict: Dictionary }) {
  return (
    <section className="section pt-0" aria-labelledby="cta-title">
      <div className="container-x">
        <Reveal className="card ring-ember relative rounded-[var(--radius-xl)] px-6 py-12 text-center sm:px-12 lg:py-16">
          <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden rounded-[inherit]">
            <div className="absolute inset-0 bg-[radial-gradient(60%_80%_at_50%_0%,rgba(255, 90, 42,0.28),transparent_70%)]" />
          </div>
          <div className="relative mx-auto max-w-2xl">
            <p className="eyebrow justify-center">{dict.home.ctaEyebrow}</p>
            <h2 id="cta-title" className="h-section mt-3">
              {dict.home.ctaBandTitle}
            </h2>
            <p className="lead mt-4">{dict.home.ctaBandBody}</p>
            <div className="mt-8">
              <Magnetic>
                <Link href={withLocale(locale, "/addins")} className="btn btn-primary btn-lg">
                  <span className="sheen" aria-hidden="true" />
                  {dict.home.ctaPrimary}
                  <Icon name="arrow" size={18} className="rtl:-scale-x-100" />
                </Link>
              </Magnetic>
            </div>
          </div>
        </Reveal>
      </div>
    </section>
  );
}
