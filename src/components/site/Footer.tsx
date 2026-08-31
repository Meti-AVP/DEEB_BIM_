import Link from "next/link";
import type { Locale } from "@/i18n/config";
import { withLocale } from "@/i18n/config";
import type { Dictionary } from "@/i18n/dictionaries/en";
import type { SiteSettings } from "@/lib/settings";
import { LogoMark, Wordmark } from "./Logo";
import { Icon } from "./Icons";
import { FooterBlueprint } from "./FooterBlueprint";

export function Footer({ locale, dict, settings }: { locale: Locale; dict: Dictionary; settings: SiteSettings }) {
  const year = new Date().getFullYear();
  const L = (p: string) => withLocale(locale, p);
  const social = [
    { key: "linkedin", href: settings.links.linkedin, icon: "linkedin" as const, label: dict.about.linkLinkedin },
    { key: "youtube", href: settings.links.youtube, icon: "youtube" as const, label: dict.about.linkYoutube },
    { key: "github", href: settings.links.github, icon: "github" as const, label: dict.about.linkGithub },
    { key: "whatsapp", href: settings.links.whatsapp, icon: "whatsapp" as const, label: dict.about.linkWhatsapp },
    { key: "email", href: settings.links.email ? `mailto:${settings.links.email}` : "", icon: "mail" as const, label: dict.about.linkEmail },
  ].filter((s) => s.href);

  return (
    <footer className="relative z-[1] mt-auto overflow-hidden border-t border-[var(--line-1)]">
      <FooterBlueprint />
      <div className="container-x relative py-14">
        <div className="grid gap-10 md:grid-cols-[1.4fr_1fr_1fr_1fr]">
          <div>
            <div className="flex items-center gap-3">
              <LogoMark size={44} />
              <Wordmark tagline={dict.meta.tagline} />
            </div>
            <p className="mt-5 max-w-sm text-sm leading-relaxed text-fg-2">{dict.footer.blurb}</p>
            {social.length ? (
              <div className="mt-5 flex gap-2">
                {social.map((s) => (
                  <a key={s.key} href={s.href} target="_blank" rel="noopener noreferrer" className="btn btn-secondary btn-icon" aria-label={s.label}>
                    <Icon name={s.icon} size={18} />
                  </a>
                ))}
              </div>
            ) : null}
          </div>
          <FooterCol title={dict.footer.product}>
            <FooterLink href={L("/addins")}>{dict.common.addins}</FooterLink>
            <FooterLink href={L("/addins?sort=newest")}>{dict.catalog.sortNewest}</FooterLink>
            <FooterLink href={L("/account")}>{dict.common.account}</FooterLink>
          </FooterCol>
          <FooterCol title={dict.footer.company}>
            <FooterLink href={L("/about")}>{dict.common.about}</FooterLink>
            <FooterLink href={L("/contact")}>{dict.common.contact}</FooterLink>
            {settings.commerce.marketplaceUrl ? (
              <li>
                <a href={settings.commerce.marketplaceUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 text-sm text-fg-2 transition hover:text-brand-300">
                  {settings.commerce.marketplaceName}
                  <Icon name="arrow-up-right" size={14} className="rtl:-scale-x-100" />
                </a>
              </li>
            ) : null}
          </FooterCol>
          <FooterCol title={dict.footer.legal}>
            <FooterLink href={L("/privacy")}>{dict.footer.privacy}</FooterLink>
            <FooterLink href={L("/terms")}>{dict.footer.terms}</FooterLink>
            <li>
              <button type="button" data-open-consent className="text-sm text-fg-2 transition hover:text-brand-300">
                {dict.footer.consent}
              </button>
            </li>
          </FooterCol>
        </div>
        <div className="divider mt-12" />
        <div className="flex flex-col gap-3 pt-6 text-xs text-fg-3 md:flex-row md:items-center md:justify-between">
          <span>
            © {year} DEEB BIM. {dict.footer.rights} {dict.footer.builtBy}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <Icon name="shield" size={14} className="text-brand-300" />
            {dict.footer.externalNote}
          </span>
        </div>
      </div>
    </footer>
  );
}

function FooterCol({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div>
      <h3 className="text-[12px] font-semibold uppercase tracking-[0.1em] text-fg-3 rtl:tracking-normal rtl:text-[13px] rtl:normal-case">{title}</h3>
      <ul className="mt-4 space-y-2.5">{children}</ul>
    </div>
  );
}
function FooterLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <li>
      <Link href={href} className="text-sm text-fg-2 transition hover:text-brand-300">
        {children}
      </Link>
    </li>
  );
}
