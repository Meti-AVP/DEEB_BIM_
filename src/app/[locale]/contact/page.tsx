import type { Metadata } from "next";
import { getDictionary } from "@/i18n";
import { isLocale, type Locale } from "@/i18n/config";
import { getCurrentUser } from "@/lib/auth/session";
import { getPublishedAddinBySlug } from "@/lib/data/addins";
import { getSiteSettings } from "@/lib/settings";
import { Icon, type IconName } from "@/components/site/Icons";
import { Reveal } from "@/components/motion/Reveal";
import { ContactForm } from "@/components/site/contact/ContactForm";

type Params = Promise<{ locale: string }>;
type Search = Promise<Record<string, string | string[] | undefined>>;

const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";
const slugRe = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { locale } = await params;
  const l: Locale = isLocale(locale) ? locale : "en";
  const dict = await getDictionary(l);
  return { title: dict.contact.title, description: dict.contact.sub, alternates: { canonical: `/${l}/contact`, languages: { en: "/en/contact", ar: "/ar/contact" } } };
}

export default async function ContactPage({ params, searchParams }: { params: Params; searchParams: Search }) {
  const [{ locale: raw }, sp] = await Promise.all([params, searchParams]);
  const locale: Locale = isLocale(raw) ? raw : "en";
  const addinSlug = first(sp.addin).slice(0, 120);
  const [dict, settings, user, addin] = await Promise.all([
    getDictionary(locale),
    getSiteSettings(),
    getCurrentUser().catch(() => null),
    slugRe.test(addinSlug) ? getPublishedAddinBySlug(locale, addinSlug).catch(() => null) : Promise.resolve(null),
  ]);

  const channels: { key: string; label: string; href: string; icon: IconName; value: string }[] = [];
  if (settings.links.email) channels.push({ key: "email", label: dict.contact.emailLink, href: `mailto:${settings.links.email}`, icon: "mail", value: settings.links.email });
  if (settings.links.whatsapp) channels.push({ key: "whatsapp", label: dict.contact.whatsappLink, href: settings.links.whatsapp, icon: "whatsapp", value: settings.links.whatsapp.replace(/^https?:\/\//, "") });
  if (settings.links.linkedin) channels.push({ key: "linkedin", label: dict.contact.linkedinLink, href: settings.links.linkedin, icon: "linkedin", value: settings.links.linkedin.replace(/^https?:\/\//, "") });

  return (
    <div className="section pt-10 sm:pt-14">
      <div className="container-x">
        <div className="grid gap-10 grid-cols-1 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.25fr)] lg:gap-14">
          {/* intro column */}
          <Reveal className="lg:pt-4">
            <p className="eyebrow">{dict.contact.eyebrow}</p>
            <h1 className="h-display mt-3 text-[38px] sm:text-[52px]">
              <span className="gradient-text">{dict.contact.title}</span>
            </h1>
            <p className="lead mt-5 max-w-lg">{dict.contact.sub}</p>
            <p className="mt-3 text-[14px] text-fg-3">{dict.contact.replyNote}</p>

            <div className="mt-8 flex gap-3 rounded-2xl border border-brand-400/25 bg-brand-500/8 p-4 sm:p-5">
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-brand-500/15 text-brand-300">
                <Icon name="shield" />
              </span>
              <div>
                <h2 className="font-semibold">{dict.contact.boundaryTitle}</h2>
                <p className="mt-1 text-[13.5px] leading-relaxed text-fg-2">{dict.contact.supportNote}</p>
              </div>
            </div>

            {channels.length ? (
              <div className="mt-10">
                <h2 className="font-display text-xl font-bold">{dict.contact.directTitle}</h2>
                <p className="mt-1 text-[13.5px] text-fg-3">{dict.contact.directSub}</p>
                <ul className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-1">
                  {channels.map((c) => (
                    <li key={c.key}>
                      <a
                        href={c.href}
                        target={c.key === "email" ? undefined : "_blank"}
                        rel={c.key === "email" ? undefined : "noopener noreferrer"}
                        className="card card-hover flex items-center gap-4 p-4"
                      >
                        <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-surface-3 text-brand-300">
                          <Icon name={c.icon} size={20} />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block text-[12px] font-semibold uppercase tracking-[0.06em] text-fg-3 rtl:tracking-normal rtl:normal-case rtl:text-[13px]">{c.label}</span>
                          <span className="block truncate text-[14.5px] text-fg" dir="ltr">
                            {c.value}
                          </span>
                        </span>
                        <Icon name="arrow-up-right" size={16} className="shrink-0 text-fg-3 rtl:-scale-x-100" />
                      </a>
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}
          </Reveal>

          {/* form column */}
          <Reveal delay={0.1}>
            <div className="card relative p-6 sm:p-8">
              <ContactForm
                prefill={{
                  name: user?.name,
                  email: user?.email,
                  addinSlug: addin ? addin.slug : undefined,
                  addinName: addin ? addin.name : undefined,
                }}
              />
            </div>
          </Reveal>
        </div>
      </div>
    </div>
  );
}
