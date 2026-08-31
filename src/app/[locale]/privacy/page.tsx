import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { isLocale, type Locale } from "@/i18n/config";
import { getDictionary } from "@/i18n";
import { getSiteSettings } from "@/lib/settings";
import { getLegal } from "@/lib/legal";
import { LegalPage } from "@/components/site/legal/LegalPage";

type Props = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  const l: Locale = isLocale(locale) ? locale : "en";
  const dict = await getDictionary(l);
  return {
    title: dict.legal.privacyTitle,
    description: dict.legal.privacyIntro,
    alternates: { canonical: `/${l}/privacy`, languages: { en: "/en/privacy", ar: "/ar/privacy", "x-default": "/en/privacy" } },
  };
}

export default async function PrivacyPage({ params }: Props) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const [dict, settings] = await Promise.all([getDictionary(locale), getSiteSettings()]);
  const doc = getLegal("privacy", locale, settings, { privacy: dict.legal.privacyTitle, terms: dict.legal.termsTitle });
  return <LegalPage locale={locale} dict={dict} doc={doc} intro={dict.legal.privacyIntro} />;
}
