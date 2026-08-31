import type { Metadata, Viewport } from "next";
import { cookies } from "next/headers";
import { notFound } from "next/navigation";
import "../globals.css";
import { fontClassNames } from "../fonts";
import { dirOf, isLocale, locales, type Locale } from "@/i18n/config";
import { getDictionary } from "@/i18n";
import { getCurrentUser } from "@/lib/auth/session";
import { getSiteSettings } from "@/lib/settings";
import { siteUrl } from "@/lib/utils";
import { LocaleProvider } from "@/components/site/LocaleProvider";
import { HeaderNav } from "@/components/site/HeaderNav";
import { Footer } from "@/components/site/Footer";
import { ConsentBanner } from "@/components/site/ConsentBanner";
import { CONSENT_COOKIE } from "@/lib/consent";
import { Tracker } from "@/components/site/Tracker";
import { Loader } from "@/components/site/Loader";
import { Cursor } from "@/components/site/Cursor";

const BOOT_SCRIPT =
  "(function(){var d=document.documentElement;d.classList.add('js');try{if(!sessionStorage.getItem('deeb_loader_seen')&&!matchMedia('(prefers-reduced-motion: reduce)').matches){sessionStorage.setItem('deeb_loader_seen','1');d.classList.add('loader');}}catch(e){}})();";

export function generateStaticParams() {
  return locales.map((locale) => ({ locale }));
}

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  const l: Locale = isLocale(locale) ? locale : "en";
  const dict = await getDictionary(l);
  const base = siteUrl();
  return {
    metadataBase: new URL(base),
    title: { default: dict.meta.defaultTitle, template: `%s · ${dict.meta.siteName}` },
    description: dict.meta.defaultDescription,
    applicationName: dict.meta.siteName,
    alternates: { canonical: `/${l}`, languages: { en: "/en", ar: "/ar", "x-default": "/en" } },
    openGraph: {
      type: "website",
      siteName: dict.meta.siteName,
      title: dict.meta.defaultTitle,
      description: dict.meta.defaultDescription,
      locale: l === "ar" ? "ar_EG" : "en_US",
      images: [{ url: "/brand/og-default.jpg", width: 1200, height: 630, alt: "DEEB BIM" }],
    },
    twitter: { card: "summary_large_image", title: dict.meta.defaultTitle, description: dict.meta.defaultDescription, images: ["/brand/og-default.jpg"] },
    robots: { index: true, follow: true },
    icons: { icon: "/icon.svg" },
  };
}

export const viewport: Viewport = {
  themeColor: "#05060f",
  colorScheme: "dark",
  width: "device-width",
  initialScale: 1,
};

export default async function LocaleLayout({ children, params }: { children: React.ReactNode; params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const [dict, user, settings, jar] = await Promise.all([getDictionary(locale), getCurrentUser().catch(() => null), getSiteSettings(), cookies()]);
  const consentRaw = jar.get(CONSENT_COOKIE)?.value;
  const consent = consentRaw === "all" || consentRaw === "essential" ? consentRaw : null;

  return (
    <html lang={locale} dir={dirOf(locale)} className={`${fontClassNames} h-full antialiased`} suppressHydrationWarning>
      <body className="flex min-h-full flex-col">
        {/* Runs before any content is parsed: flags scripting (so reveals may start hidden) and gates the
            once-per-session loader before first paint. Without JS nothing is ever hidden. */}
        <script dangerouslySetInnerHTML={{ __html: BOOT_SCRIPT }} />
        <LocaleProvider locale={locale} dict={dict}>
          <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:start-4 focus:top-4 focus:z-[100] focus:rounded-lg focus:bg-brand-600 focus:px-4 focus:py-2 focus:text-white">
            {dict.common.skipToContent}
          </a>
          <div className="ambient" aria-hidden="true" />
          <Loader />
          <HeaderNav user={user ? { name: user.name, role: user.role } : null} />
          <main id="main" className="relative z-[1] flex-1 pt-[var(--header-h)]">
            {children}
          </main>
          <Footer locale={locale} dict={dict} settings={settings} />
          <ConsentBanner initial={consent} />
          <Tracker />
          <Cursor />
        </LocaleProvider>
      </body>
    </html>
  );
}
