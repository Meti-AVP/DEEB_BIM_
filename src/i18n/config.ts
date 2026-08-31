export const locales = ["en", "ar"] as const;
export type Locale = (typeof locales)[number];
export const defaultLocale: Locale = "en";
export const LOCALE_COOKIE = "deeb_locale";

export function isLocale(value: string | undefined | null): value is Locale {
  return !!value && (locales as readonly string[]).includes(value);
}

export function dirOf(locale: Locale): "ltr" | "rtl" {
  return locale === "ar" ? "rtl" : "ltr";
}

/** Strip a leading locale segment from a pathname → "/addins/x" */
export function stripLocale(pathname: string): string {
  const m = pathname.match(/^\/(en|ar)(?=\/|$)/);
  return m ? pathname.slice(m[0].length) || "/" : pathname;
}

/** Prefix a locale onto a locale-less path → "/ar/addins/x" */
export function withLocale(locale: Locale, path: string): string {
  const clean = stripLocale(path.startsWith("/") ? path : `/${path}`);
  return `/${locale}${clean === "/" ? "" : clean}`;
}

export function localeName(locale: Locale): string {
  return locale === "ar" ? "العربية" : "English";
}

/** Locale-aware number/date helpers (Arabic uses Western digits for engineering clarity). */
export function fmtNumber(locale: Locale, n: number, opts?: Intl.NumberFormatOptions) {
  return new Intl.NumberFormat(locale === "ar" ? "ar-EG-u-nu-latn" : "en-US", opts).format(n);
}
export function fmtCurrency(locale: Locale, amount: number, currency = "USD") {
  return new Intl.NumberFormat(locale === "ar" ? "ar-EG-u-nu-latn" : "en-US", {
    style: "currency",
    currency,
    maximumFractionDigits: 2,
  }).format(amount);
}
export function fmtDate(locale: Locale, d: Date | string | number, opts?: Intl.DateTimeFormatOptions) {
  const date = typeof d === "string" || typeof d === "number" ? new Date(d) : d;
  return new Intl.DateTimeFormat(locale === "ar" ? "ar-EG-u-nu-latn" : "en-GB", {
    dateStyle: "medium",
    ...opts,
  }).format(date);
}
export function fmtDateTime(locale: Locale, d: Date | string | number) {
  const date = typeof d === "string" || typeof d === "number" ? new Date(d) : d;
  return new Intl.DateTimeFormat(locale === "ar" ? "ar-EG-u-nu-latn" : "en-GB", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
}
