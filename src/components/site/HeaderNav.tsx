"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { useLocale } from "./LocaleProvider";
import { LogoMark, Wordmark } from "./Logo";
import { Icon } from "./Icons";
import { LangSwitch } from "./LangSwitch";
import { stripLocale, withLocale } from "@/i18n/config";
import { cn } from "@/lib/utils";
import { gsap, prefersReducedMotion } from "@/lib/gsap";

export type NavUser = { name: string; role: "customer" | "admin" } | null;

export function HeaderNav({ user }: { user: NavUser }) {
  const { locale, dict } = useLocale();
  const pathname = usePathname();
  const path = stripLocale(pathname || "/");
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 12);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  // close the sheet whenever the route changes (state-adjust-on-prop-change pattern)
  const [lastPath, setLastPath] = useState(pathname);
  if (lastPath !== pathname) {
    setLastPath(pathname);
    setOpen(false);
  }

  // open sheet = modal region: lock scroll, move focus in, trap Tab, restore focus to the burger on close
  const sheetRef = useRef<HTMLDivElement>(null);
  const toggleRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!open) return;
    const sheet = sheetRef.current;
    const toggle = toggleRef.current;
    const focusables = () =>
      Array.from(sheet?.querySelectorAll<HTMLElement>('a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])') ?? []).filter((el) => el.offsetParent !== null);
    document.documentElement.style.overflow = "hidden";
    const raf = requestAnimationFrame(() => focusables()[0]?.focus());
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        return;
      }
      if (e.key !== "Tab") return;
      const list = [toggle, ...focusables()].filter((el): el is HTMLElement => !!el);
      if (!list.length) return;
      const first = list[0];
      const last = list[list.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => {
      cancelAnimationFrame(raf);
      document.documentElement.style.overflow = "";
      window.removeEventListener("keydown", onKey);
      toggle?.focus();
    };
  }, [open]);

  const links = [
    { href: "/", label: dict.common.home, active: path === "/" },
    { href: "/addins", label: dict.common.addins, active: path.startsWith("/addins") },
    { href: "/about", label: dict.common.about, active: path === "/about" },
    { href: "/contact", label: dict.common.contact, active: path === "/contact" },
  ];
  const activeIndex = links.findIndex((l) => l.active);

  // sliding orange indicator: rests under the active item, follows hover/focus, returns on leave.
  // offsetLeft is physical, so the same maths works in LTR and RTL.
  const navRef = useRef<HTMLElement>(null);
  const indicatorRef = useRef<HTMLSpanElement>(null);
  const moveIndicator = useCallback((index: number) => {
    const nav = navRef.current;
    const ind = indicatorRef.current;
    if (!nav || !ind) return;
    const target = nav.querySelectorAll<HTMLElement>("[data-nav-item]")[index];
    if (!target) {
      gsap.to(ind, { opacity: 0, duration: 0.2, overwrite: true });
      return;
    }
    const vars = { x: target.offsetLeft, width: target.offsetWidth, opacity: 1 };
    const hidden = Number(gsap.getProperty(ind, "opacity")) < 0.05;
    if (prefersReducedMotion() || hidden) gsap.set(ind, vars);
    else gsap.to(ind, { ...vars, duration: 0.45, ease: "expo.out", overwrite: true });
  }, []);
  useEffect(() => {
    moveIndicator(activeIndex);
    const onResize = () => moveIndicator(activeIndex);
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, [activeIndex, locale, moveIndicator]);

  const accountLink = user
    ? { href: user.role === "admin" ? "/admin" : "/account", label: user.role === "admin" ? dict.common.admin : dict.common.account }
    : { href: `/signin?returnTo=${encodeURIComponent(path)}`, label: dict.common.signIn };

  const lifted = scrolled || open;

  return (
    <header className="fixed inset-x-0 top-0 z-50 md:px-4 md:pt-3 lg:px-6">
      <div
        className={cn(
          "relative mx-auto flex h-[var(--header-h)] items-center justify-between gap-3 px-4 transition-[background-color,border-color,box-shadow] duration-300",
          "md:h-[60px] md:max-w-[1240px] md:rounded-full md:border md:px-3 md:ps-3.5 md:backdrop-blur-xl md:backdrop-saturate-150",
          lifted
            ? "border-b border-[rgba(255,122,79,0.22)] bg-[var(--glass-2)] backdrop-blur-xl backdrop-saturate-150 shadow-[0_1px_0_rgba(255,160,127,0.12),0_18px_40px_-18px_rgba(255,90,42,0.32),0_10px_30px_-16px_rgba(0,0,0,0.8)] md:border-[rgba(255,122,79,0.22)]"
            : "border-b border-transparent md:border-[var(--line-1)] md:bg-[rgba(12,14,20,0.42)] md:shadow-[0_10px_30px_-18px_rgba(0,0,0,0.7)]",
        )}
      >
        <Link href={withLocale(locale, "/")} className="group flex shrink-0 items-center gap-3 rounded-full pe-2" aria-label="DEEB BIM">
          <span className="relative grid h-11 w-11 place-items-center rounded-full bg-surface-1/70 ring-1 ring-[var(--line-1)] transition-shadow duration-300 group-hover:shadow-[var(--shadow-glow)] group-hover:ring-[var(--line-2)]">
            <LogoMark size={34} />
          </span>
          <Wordmark tagline={dict.meta.tagline} className="hidden sm:flex" />
        </Link>

        <nav
          ref={navRef}
          aria-label={dict.nav.primaryAria}
          className="relative hidden items-center gap-0.5 md:flex"
          onMouseLeave={() => moveIndicator(activeIndex)}
          onBlur={(e) => {
            if (!e.currentTarget.contains(e.relatedTarget as Node | null)) moveIndicator(activeIndex);
          }}
        >
          <span
            ref={indicatorRef}
            aria-hidden="true"
            className="pointer-events-none absolute left-0 top-1/2 h-10 -translate-y-1/2 rounded-full bg-brand-500/12 opacity-0 ring-1 ring-inset ring-brand-400/20 after:absolute after:inset-x-4 after:bottom-0 after:h-[2px] after:rounded-full after:bg-brand-400 after:shadow-[0_0_12px_var(--color-brand-400)]"
          />
          {links.map((l, i) => (
            <Link
              key={l.href}
              href={withLocale(locale, l.href)}
              data-nav-item
              className={cn(
                "relative z-[1] inline-flex h-10 items-center rounded-full px-4 text-[14.5px] font-medium transition-colors duration-200",
                l.active ? "text-fg" : "text-fg-2 hover:text-fg focus-visible:text-fg",
              )}
              aria-current={l.active ? "page" : undefined}
              onMouseEnter={() => moveIndicator(i)}
              onFocus={() => moveIndicator(i)}
            >
              {l.label}
            </Link>
          ))}
        </nav>

        <div className="flex shrink-0 items-center gap-2">
          <LangSwitch className="hidden sm:inline-flex" />
          <Link href={withLocale(locale, accountLink.href)} className="btn btn-secondary btn-sm hidden rounded-full md:inline-flex">
            <Icon name={user?.role === "admin" ? "settings" : "user"} size={16} />
            {accountLink.label}
          </Link>
          {!user ? (
            <Link href={withLocale(locale, "/signup")} className="btn btn-primary btn-sm hidden rounded-full md:inline-flex">
              {dict.common.signUp}
              <Icon name="arrow" size={15} className="rtl:-scale-x-100" />
            </Link>
          ) : null}
          <button
            ref={toggleRef}
            type="button"
            className="btn btn-secondary btn-icon rounded-full md:hidden"
            aria-expanded={open}
            aria-controls="mobile-nav"
            aria-label={open ? dict.nav.closeMenu : dict.nav.openMenu}
            onClick={() => setOpen((v) => !v)}
          >
            <Icon name={open ? "close" : "menu"} size={20} />
          </button>
        </div>
      </div>

      {/* mobile sheet */}
      <div
        id="mobile-nav"
        ref={sheetRef}
        className={cn(
          "md:hidden fixed inset-x-0 top-[var(--header-h)] bottom-0 z-40 overflow-y-auto bg-surface-0/96 backdrop-blur-2xl transition-all duration-300",
          open ? "pointer-events-auto opacity-100 translate-y-0" : "pointer-events-none opacity-0 -translate-y-2",
        )}
        aria-hidden={!open}
        inert={!open}
      >
        <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-brand-400/50 to-transparent" />
        <div className="container-x flex min-h-full flex-col py-6">
          <ul className="flex flex-col gap-1.5">
            {links.map((l, i) => (
              <li key={l.href}>
                <Link
                  href={withLocale(locale, l.href)}
                  className={cn(
                    "group relative flex items-center gap-4 rounded-2xl border px-4 py-4 text-[19px] font-semibold transition-colors",
                    l.active ? "border-brand-400/30 bg-brand-500/12 text-fg" : "border-transparent text-fg-2 hover:border-[var(--line-1)] hover:bg-brand-500/6 hover:text-fg",
                  )}
                  aria-current={l.active ? "page" : undefined}
                >
                  <span className={cn("font-display text-[12px] tabular-nums tracking-widest", l.active ? "text-brand-300" : "text-fg-4")} dir="ltr" aria-hidden="true">
                    {String(i + 1).padStart(2, "0")}
                  </span>
                  <span className="flex-1">{l.label}</span>
                  <Icon name="arrow" className={cn("rtl:-scale-x-100 transition-transform group-hover:translate-x-0.5 rtl:group-hover:-translate-x-0.5", l.active ? "text-brand-300" : "text-fg-3")} size={18} />
                  {l.active ? <span aria-hidden="true" className="absolute inset-y-4 start-0 w-[3px] rounded-full bg-brand-400 shadow-[0_0_12px_var(--color-brand-400)]" /> : null}
                </Link>
              </li>
            ))}
          </ul>
          <div className="divider my-5" />
          <div className="flex flex-col gap-2.5">
            {!user ? (
              <Link href={withLocale(locale, "/signup")} className="btn btn-primary btn-lg w-full">
                {dict.common.signUp}
                <Icon name="arrow" size={18} className="rtl:-scale-x-100" />
              </Link>
            ) : null}
            <Link href={withLocale(locale, accountLink.href)} className="btn btn-secondary btn-lg w-full">
              <Icon name={user?.role === "admin" ? "settings" : "user"} size={18} />
              {accountLink.label}
            </Link>
          </div>
          <div className="mt-auto flex items-center justify-between pt-8 text-sm text-fg-3">
            <span>{dict.common.language}</span>
            <LangSwitch />
          </div>
        </div>
      </div>
    </header>
  );
}
