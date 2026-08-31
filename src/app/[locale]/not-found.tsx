import Link from "next/link";
import { headers } from "next/headers";
import { isLocale, withLocale, type Locale } from "@/i18n/config";
import { getDictionary } from "@/i18n";
import { LogoMark } from "@/components/site/Logo";
import { Icon } from "@/components/site/Icons";

export default async function NotFound() {
  // Locale is not available via params in not-found; infer from the path header set by Next/proxy or default to en.
  const h = await headers();
  const ref = h.get("x-invoke-path") || h.get("referer") || "";
  const m = ref.match(/\/(en|ar)(\/|$)/);
  const locale: Locale = m && isLocale(m[1]) ? m[1] : "en";
  const dict = await getDictionary(locale);
  return (
    <section className="section" dir={locale === "ar" ? "rtl" : "ltr"}>
      <div className="container-x flex min-h-[60vh] flex-col items-center justify-center text-center">
        <LogoMark size={96} className="opacity-80" />
        <p className="eyebrow mt-8">404</p>
        <h1 className="h-section mt-3 gradient-text">{dict.errors.notFoundTitle}</h1>
        <p className="lead mt-4 max-w-md">{dict.errors.notFoundBody}</p>
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <Link href={withLocale(locale, "/")} className="btn btn-primary">
            <Icon name="home" size={16} />
            {dict.errors.goHome}
          </Link>
          <Link href={withLocale(locale, "/addins")} className="btn btn-secondary">
            {dict.errors.browse}
            <Icon name="arrow" size={16} className="rtl:-scale-x-100" />
          </Link>
        </div>
      </div>
    </section>
  );
}
