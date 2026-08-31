/**
 * Bilingual, email-client-safe HTML templates (table layout, inline styles, no external CSS / SVG).
 * Each template returns { subject, html, text }. Copy lives in the dictionaries under `email.*`.
 * Imports the dictionaries directly (not `@/i18n`, which is server-only) so scripts can render them too.
 */
import en from "@/i18n/dictionaries/en";
import ar from "@/i18n/dictionaries/ar";
import type { Locale } from "@/i18n/config";
import { withLocale } from "@/i18n/config";
import { siteUrl } from "@/lib/utils";
import { escapeHtml } from "./provider";

export type RenderedEmail = { subject: string; html: string; text: string };

const C = {
  page: "#07080c",
  card: "#12151d",
  cardLine: "#242a37",
  fg: "#f5f2ee",
  fg2: "#b8b3ac",
  fg3: "#7d8290",
  brand: "#ff5a2a",
  brandText: "#180905",
  cyan: "#22d3ee",
} as const;

const FONT_EN = "'Segoe UI', -apple-system, BlinkMacSystemFont, Roboto, Helvetica, Arial, sans-serif";
const FONT_AR = "'Segoe UI', Tahoma, 'Noto Naskh Arabic', 'Geeza Pro', Arial, sans-serif";

function dictFor(locale: Locale) {
  return locale === "ar" ? ar.email : en.email;
}

function fill(text: string, vars: Record<string, string | number>): string {
  return text.replace(/\{(\w+)\}/g, (_, k: string) => (k in vars ? String(vars[k]) : `{${k}}`));
}

function firstName(name: string): string {
  return name.trim().split(/\s+/)[0] || name.trim();
}

/* ───────────────────────── shell ───────────────────────── */
type ShellOpts = {
  locale: Locale;
  preheader: string;
  title: string;
  /** paragraphs (already escaped HTML allowed) */
  paragraphs: string[];
  cta?: { label: string; href: string };
  /** small note under the button (e.g. expiry) */
  note?: string;
  /** "why you received this" line in the footer */
  why: string;
  /** optional meta block (contact notification) rendered above the paragraphs */
  metaRows?: { label: string; value: string; dir?: "ltr" | "rtl" }[];
};

function shell(o: ShellOpts): string {
  const rtl = o.locale === "ar";
  const d = dictFor(o.locale);
  const dir = rtl ? "rtl" : "ltr";
  const align = rtl ? "right" : "left";
  const font = rtl ? FONT_AR : FONT_EN;
  const base = siteUrl();
  const header = `${base}/brand/email-header.png`;
  const privacy = `${base}${withLocale(o.locale, "/privacy")}`;
  const text = `font-family:${font};font-size:15px;line-height:1.7;color:${C.fg2};text-align:${align};margin:0 0 16px`;

  const meta = o.metaRows?.length
    ? `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 20px;border:1px solid ${C.cardLine};border-radius:12px;background:${C.page}">
        ${o.metaRows
          .map(
            (r) => `<tr>
          <td style="padding:10px 14px;font-family:${font};font-size:12px;letter-spacing:.04em;text-transform:uppercase;color:${C.fg3};white-space:nowrap;vertical-align:top;border-bottom:1px solid ${C.cardLine};text-align:${align}">${escapeHtml(r.label)}</td>
          <td dir="${r.dir ?? dir}" style="padding:10px 14px;font-family:${font};font-size:14px;color:${C.fg};vertical-align:top;border-bottom:1px solid ${C.cardLine};text-align:${r.dir === "ltr" ? "left" : align};word-break:break-word">${escapeHtml(r.value)}</td>
        </tr>`,
          )
          .join("")}
      </table>`
    : "";

  const cta = o.cta
    ? `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:8px 0 20px">
        <tr>
          <td align="${align}" style="text-align:${align}">
            <table role="presentation" cellpadding="0" cellspacing="0" border="0" style="display:inline-table">
              <tr>
                <td bgcolor="${C.brand}" style="border-radius:12px;background:${C.brand}">
                  <a href="${escapeHtml(o.cta.href)}" target="_blank" style="display:inline-block;padding:14px 26px;font-family:${font};font-size:15px;font-weight:700;color:${C.brandText};text-decoration:none;border-radius:12px;mso-padding-alt:0">${escapeHtml(o.cta.label)}</a>
                </td>
              </tr>
            </table>
          </td>
        </tr>
      </table>
      ${o.note ? `<p style="${text};font-size:13px;color:${C.fg3}">${escapeHtml(o.note)}</p>` : ""}
      <p style="${text};font-size:12.5px;color:${C.fg3}">${escapeHtml(d.linkFallback)}<br><a href="${escapeHtml(o.cta.href)}" style="color:${C.cyan};word-break:break-all;direction:ltr;unicode-bidi:embed">${escapeHtml(o.cta.href)}</a></p>`
    : "";

  return `<!doctype html>
<html lang="${o.locale}" dir="${dir}" xmlns="http://www.w3.org/1999/xhtml">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="x-apple-disable-message-reformatting">
<meta name="color-scheme" content="dark">
<meta name="supported-color-schemes" content="dark">
<title>${escapeHtml(o.title)}</title>
</head>
<body style="margin:0;padding:0;background:${C.page};-webkit-text-size-adjust:100%">
<div style="display:none;width:0;max-width:0;height:0;max-height:0;overflow:hidden;opacity:0;color:transparent;font-size:1px;line-height:1px;mso-hide:all">${escapeHtml(o.preheader)}${" &zwnj;&nbsp;".repeat(40)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="${C.page}" style="background:${C.page}">
  <tr>
    <td align="center" style="padding:28px 12px 40px">
      <table role="presentation" width="600" cellpadding="0" cellspacing="0" border="0" style="width:100%;max-width:600px">
        <tr>
          <td style="border-radius:18px 18px 0 0;overflow:hidden;line-height:0">
            <a href="${escapeHtml(base)}" target="_blank" style="display:block;line-height:0">
              <img src="${escapeHtml(header)}" width="600" height="160" alt="DEEB BIM" style="display:block;width:100%;max-width:600px;height:auto;border:0;border-radius:18px 18px 0 0">
            </a>
          </td>
        </tr>
        <tr>
          <td bgcolor="${C.card}" style="background:${C.card};border:1px solid ${C.cardLine};border-top:0;border-radius:0 0 18px 18px;padding:32px 32px 24px">
            <h1 style="font-family:${font};font-size:24px;line-height:1.3;font-weight:700;color:${C.fg};margin:0 0 18px;text-align:${align}">${escapeHtml(o.title)}</h1>
            ${meta}
            ${o.paragraphs.map((p) => `<p style="${text}">${p}</p>`).join("\n            ")}
            ${cta}
          </td>
        </tr>
        <tr>
          <td style="padding:22px 12px 0;font-family:${font};font-size:12px;line-height:1.7;color:${C.fg3};text-align:center">
            <p style="margin:0 0 6px"><span style="color:${C.brand};font-weight:700">DEEB</span> <span style="color:${C.cyan};font-weight:700">BIM</span> &middot; ${escapeHtml(d.tagline)}</p>
            <p style="margin:0 0 6px">${escapeHtml(o.why)}</p>
            <p style="margin:0"><a href="${escapeHtml(base)}" style="color:${C.fg3};text-decoration:underline" dir="ltr">${escapeHtml(base.replace(/^https?:\/\//, ""))}</a> &middot; <a href="${escapeHtml(privacy)}" style="color:${C.fg3};text-decoration:underline">${escapeHtml(d.privacy)}</a></p>
          </td>
        </tr>
      </table>
    </td>
  </tr>
</table>
</body>
</html>`;
}

function plain(o: { title: string; lines: string[]; link?: string; linkLabel?: string; why: string; locale: Locale }): string {
  const d = dictFor(o.locale);
  const base = siteUrl();
  const out = ["DEEB BIM", "", o.title, "", ...o.lines];
  if (o.link) out.push("", `${o.linkLabel ?? ""}${o.linkLabel ? ": " : ""}${o.link}`);
  out.push("", "—", o.why, `${base} · ${d.privacy}: ${base}${withLocale(o.locale, "/privacy")}`);
  return out.join("\n");
}

/* ───────────────────────── templates ───────────────────────── */
export function verifyEmail(p: { locale: Locale; name: string; link: string }): RenderedEmail {
  const d = dictFor(p.locale);
  const name = firstName(p.name);
  return {
    subject: d.verifySubject,
    html: shell({
      locale: p.locale,
      preheader: d.verifyPreheader,
      title: d.verifyTitle,
      paragraphs: [escapeHtml(fill(d.greeting, { name })), escapeHtml(d.verifyBody)],
      cta: { label: d.verifyCta, href: p.link },
      note: d.verifyExpires,
      why: d.whyVerify,
    }),
    text: plain({ locale: p.locale, title: d.verifyTitle, lines: [fill(d.greeting, { name }), "", d.verifyBody, "", d.verifyExpires], link: p.link, linkLabel: d.verifyCta, why: d.whyVerify }),
  };
}

export function resetPassword(p: { locale: Locale; name: string; link: string; expiresMinutes: number }): RenderedEmail {
  const d = dictFor(p.locale);
  const name = firstName(p.name);
  const expires = fill(d.resetExpires, { minutes: p.expiresMinutes });
  return {
    subject: d.resetSubject,
    html: shell({
      locale: p.locale,
      preheader: d.resetPreheader,
      title: d.resetTitle,
      paragraphs: [escapeHtml(fill(d.greeting, { name })), escapeHtml(d.resetBody), escapeHtml(d.resetIgnore)],
      cta: { label: d.resetCta, href: p.link },
      note: expires,
      why: d.whyReset,
    }),
    text: plain({ locale: p.locale, title: d.resetTitle, lines: [fill(d.greeting, { name }), "", d.resetBody, "", expires, d.resetIgnore], link: p.link, linkLabel: d.resetCta, why: d.whyReset }),
  };
}

export function welcome(p: { locale: Locale; name: string; accountUrl: string }): RenderedEmail {
  const d = dictFor(p.locale);
  const name = firstName(p.name);
  return {
    subject: d.welcomeSubject,
    html: shell({
      locale: p.locale,
      preheader: d.welcomePreheader,
      title: fill(d.welcomeTitle, { name }),
      paragraphs: [escapeHtml(d.welcomeBody), escapeHtml(d.welcomeNext)],
      cta: { label: d.welcomeCta, href: p.accountUrl },
      why: d.whyWelcome,
    }),
    text: plain({ locale: p.locale, title: fill(d.welcomeTitle, { name }), lines: [d.welcomeBody, "", d.welcomeNext], link: p.accountUrl, linkLabel: d.welcomeCta, why: d.whyWelcome }),
  };
}

/** Owner-facing notification (English; the site owner's working language). */
export function contactNotification(p: { name: string; email: string; subject: string; message: string; addinSlug?: string | null; adminUrl: string }): RenderedEmail {
  const d = en.email;
  const subjectLine = p.subject.trim() || d.contactNoSubject;
  const rows = [
    { label: d.contactFrom, value: p.name },
    { label: d.contactEmail, value: p.email, dir: "ltr" as const },
    ...(p.addinSlug ? [{ label: d.contactAddin, value: p.addinSlug, dir: "ltr" as const }] : []),
    { label: d.contactSubjectLabel, value: subjectLine },
  ];
  const message = escapeHtml(p.message).replace(/\r?\n/g, "<br>");
  return {
    subject: fill(d.contactSubject, { subject: subjectLine, name: p.name }),
    html: shell({
      locale: "en",
      preheader: fill(d.contactPreheader, { name: p.name }),
      title: d.contactTitle,
      metaRows: rows,
      paragraphs: [`<span style="white-space:pre-wrap;color:${C.fg}">${message}</span>`, escapeHtml(d.contactReplyHint)],
      cta: { label: d.contactCta, href: p.adminUrl },
      why: d.whyContact,
    }),
    text: plain({
      locale: "en",
      title: d.contactTitle,
      lines: [`${d.contactFrom}: ${p.name} <${p.email}>`, ...(p.addinSlug ? [`${d.contactAddin}: ${p.addinSlug}`] : []), `${d.contactSubjectLabel}: ${subjectLine}`, "", p.message, "", d.contactReplyHint],
      link: p.adminUrl,
      linkLabel: d.contactCta,
      why: d.whyContact,
    }),
  };
}
