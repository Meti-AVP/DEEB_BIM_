"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { useLocale } from "@/components/site/LocaleProvider";
import { LogoMark, Wordmark } from "@/components/site/Logo";
import { Icon, type IconName } from "@/components/site/Icons";
import { LangSwitch } from "@/components/site/LangSwitch";
import { signOutAction } from "@/lib/actions/session";
import { stripLocale, withLocale } from "@/i18n/config";
import { cn } from "@/lib/utils";

export type ShellUser = { name: string; email: string };
export type NavCounts = { newMessages: number; unmatchedOrders: number };

type Item = { href: string; label: string; icon: IconName; badge?: number; exact?: boolean };
type Group = { label: string; items: Item[] };

function useGroups(counts: NavCounts): Group[] {
  const { dict } = useLocale();
  const n = dict.admin.nav;
  return [
    {
      label: n.workspace,
      items: [
        { href: "/admin", label: n.overview, icon: "grid", exact: true },
        { href: "/admin/products", label: n.products, icon: "cube" },
        { href: "/admin/media", label: n.media, icon: "image" },
      ],
    },
    {
      label: n.commerce,
      items: [
        { href: "/admin/people", label: n.people, icon: "users" },
        { href: "/admin/purchases", label: n.purchases, icon: "cart", badge: counts.unmatchedOrders },
        { href: "/admin/messages", label: n.messages, icon: "inbox", badge: counts.newMessages },
      ],
    },
    {
      label: n.administration,
      items: [
        { href: "/admin/site", label: n.site, icon: "building" },
        { href: "/admin/integration", label: n.integration, icon: "plug" },
        { href: "/admin/settings", label: n.settings, icon: "settings" },
      ],
    },
  ];
}

export function AdminNav({ counts, onNavigate, idPrefix }: { counts: NavCounts; onNavigate?: () => void; idPrefix?: string }) {
  const { locale, dict } = useLocale();
  const pathname = usePathname();
  const path = stripLocale(pathname || "/");
  const groups = useGroups(counts);
  return (
    <nav aria-label={dict.admin.shell.menu} className="flex flex-col">
      {groups.map((g) => (
        <div key={g.label}>
          <p className="admin-nav-group" id={`${idPrefix ?? "nav"}-${g.label}`}>
            {g.label}
          </p>
          <ul className="flex flex-col gap-0.5" aria-labelledby={`${idPrefix ?? "nav"}-${g.label}`}>
            {g.items.map((it) => {
              const active = it.exact ? path === it.href : path === it.href || path.startsWith(it.href + "/");
              return (
                <li key={it.href}>
                  <Link href={withLocale(locale, it.href)} className="admin-nav-link" aria-current={active ? "page" : undefined} onClick={onNavigate}>
                    <Icon name={it.icon} size={18} className={cn("shrink-0", active ? "text-brand-200" : "text-fg-3")} />
                    <span className="flex-1 truncate">{it.label}</span>
                    {it.badge ? (
                      <span className="badge badge-ember h-5 px-2 text-[11px] tnum" aria-label={dict.admin.shell.badgeCount.replace("{count}", String(it.badge))}>
                        {it.badge > 99 ? "99+" : it.badge}
                      </span>
                    ) : null}
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </nav>
  );
}

function UserChip({ user }: { user: ShellUser }) {
  const { locale, dict } = useLocale();
  const initial = (user.name || user.email).trim().charAt(0).toUpperCase();
  return (
    <div className="card-solid flex items-center gap-3 rounded-2xl border border-[var(--line-1)] p-3">
      <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-gradient-to-br from-brand-300 to-brand-500 font-display text-base font-bold text-[#180905] shadow-[var(--shadow-glow)]" aria-hidden="true">
        {initial}
      </span>
      <div className="min-w-0 flex-1">
        <p className="truncate text-[14px] font-semibold text-fg">{user.name}</p>
        <p className="truncate text-[12px] text-fg-3" dir="ltr">
          {user.email}
        </p>
      </div>
      <form action={signOutAction}>
        <input type="hidden" name="locale" value={locale} />
        <button type="submit" className="btn btn-ghost btn-icon h-10 w-10" aria-label={dict.common.signOut} title={dict.common.signOut}>
          <Icon name="logout" size={17} className="rtl:-scale-x-100" />
        </button>
      </form>
    </div>
  );
}

export function AdminShell({ user, counts, children }: { user: ShellUser; counts: NavCounts; children: ReactNode }) {
  const { locale, dict } = useLocale();
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const drawerRef = useRef<HTMLDivElement>(null);
  const openerRef = useRef<HTMLButtonElement>(null);
  const drawerId = useId();

  // close on route change
  const [lastPath, setLastPath] = useState(pathname);
  if (lastPath !== pathname) {
    setLastPath(pathname);
    setOpen(false);
  }

  useEffect(() => {
    if (!open) return;
    const drawer = drawerRef.current;
    const opener = openerRef.current;
    const focusables = () =>
      Array.from(drawer?.querySelectorAll<HTMLElement>('a[href], button:not([disabled]), input, [tabindex]:not([tabindex="-1"])') ?? []).filter((el) => el.offsetParent !== null);
    const first = focusables()[0];
    first?.focus();
    document.documentElement.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        return;
      }
      if (e.key === "Tab") {
        const list = focusables();
        if (!list.length) return;
        const a = list[0];
        const z = list[list.length - 1];
        if (e.shiftKey && document.activeElement === a) {
          e.preventDefault();
          z.focus();
        } else if (!e.shiftKey && document.activeElement === z) {
          e.preventDefault();
          a.focus();
        }
      }
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.documentElement.style.overflow = "";
      window.removeEventListener("keydown", onKey);
      opener?.focus();
    };
  }, [open]);

  const brand = (
    <Link href={withLocale(locale, "/admin")} className="flex items-center gap-3" aria-label={dict.admin.title}>
      <LogoMark size={36} />
      <span className="flex flex-col leading-tight">
        <Wordmark />
        <span className="eyebrow mt-1 text-[10.5px] rtl:text-[12px]">{dict.admin.title}</span>
      </span>
    </Link>
  );

  return (
    <div className="admin-root relative lg:grid lg:grid-cols-[var(--sidebar-w)_minmax(0,1fr)]">
      {/* desktop sidebar (start side) */}
      <aside className="sticky top-[var(--header-h)] hidden h-[calc(100vh-var(--header-h))] flex-col border-e border-[var(--line-1)] bg-surface-1/70 backdrop-blur-xl lg:flex" aria-label={dict.admin.shell.menu}>
        <div className="border-b border-[var(--line-1)] px-5 py-5">{brand}</div>
        <div className="flex-1 overflow-y-auto px-4 pb-4">
          <AdminNav counts={counts} idPrefix="side" />
        </div>
        <div className="space-y-3 border-t border-[var(--line-1)] p-4">
          <Link href={withLocale(locale, "/")} className="btn btn-ghost btn-sm w-full justify-start gap-2 text-fg-3">
            <Icon name="external" size={15} />
            {dict.admin.viewSite}
          </Link>
          <UserChip user={user} />
        </div>
      </aside>

      {/* content column */}
      <div className="min-w-0">
        {/* mobile top bar */}
        <div className="glass-nav sticky top-[var(--header-h)] z-30 flex items-center justify-between gap-3 px-4 py-2.5 lg:hidden">
          <button
            ref={openerRef}
            type="button"
            className="btn btn-secondary btn-sm min-w-0 gap-2"
            aria-expanded={open}
            aria-controls={drawerId}
            aria-label={dict.admin.common.openMenu}
            onClick={() => setOpen(true)}
          >
            <Icon name="menu" size={18} className="shrink-0" />
            <span className="truncate">{dict.admin.title}</span>
          </button>
          <div className="flex shrink-0 items-center gap-1">
            <LangSwitch />
            <Link href={withLocale(locale, "/")} className="btn btn-ghost btn-sm gap-2">
              <Icon name="external" size={15} />
              <span className="hidden sm:inline">{dict.admin.viewSite}</span>
            </Link>
          </div>
        </div>
        <div className="mx-auto w-full max-w-[1440px] px-4 py-6 sm:px-6 lg:px-8 lg:py-8 xl:px-10">{children}</div>
      </div>

      {/* mobile drawer */}
      <div className="admin-scrim lg:hidden" data-open={open} onClick={() => setOpen(false)} aria-hidden="true" />
      <div
        ref={drawerRef}
        id={drawerId}
        className="admin-drawer lg:hidden"
        data-open={open}
        role="dialog"
        aria-modal="true"
        aria-label={dict.admin.shell.menu}
        aria-hidden={!open}
        inert={!open}
      >
        <div className="flex items-center justify-between border-b border-[var(--line-1)] px-4 py-4">
          {brand}
          <button type="button" className="btn btn-ghost btn-icon" onClick={() => setOpen(false)} aria-label={dict.admin.shell.closeMenu}>
            <Icon name="close" size={20} />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto px-3 pb-4">
          <AdminNav counts={counts} onNavigate={() => setOpen(false)} idPrefix="drawer" />
        </div>
        <div className="space-y-3 border-t border-[var(--line-1)] p-3">
          <Link href={withLocale(locale, "/")} className="btn btn-ghost btn-sm w-full justify-start gap-2 text-fg-3">
            <Icon name="external" size={15} />
            {dict.admin.viewSite}
          </Link>
          <UserChip user={user} />
        </div>
      </div>
    </div>
  );
}
