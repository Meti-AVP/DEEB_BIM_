"use client";
import Link from "next/link";
import { useEffect, useId, useState } from "react";
import { useLocale } from "./LocaleProvider";
import { withLocale } from "@/i18n/config";
import { Icon } from "./Icons";
import { cn } from "@/lib/utils";

import { CONSENT_COOKIE } from "@/lib/consent";
export { CONSENT_COOKIE };

export function readConsent(): "essential" | "all" | null {
  if (typeof document === "undefined") return null;
  const m = document.cookie.match(new RegExp(`(?:^|; )${CONSENT_COOKIE}=(essential|all)`));
  return (m?.[1] as "essential" | "all") ?? null;
}

export function ConsentBanner({ initial }: { initial: "essential" | "all" | null }) {
  const { locale, dict } = useLocale();
  const [open, setOpen] = useState(initial === null);
  const [busy, setBusy] = useState(false);
  const titleId = useId();

  useEffect(() => {
    const handler = (e: Event) => {
      const t = e.target as HTMLElement | null;
      if (t?.closest?.("[data-open-consent]")) {
        e.preventDefault();
        setOpen(true);
      }
    };
    document.addEventListener("click", handler);
    return () => document.removeEventListener("click", handler);
  }, []);

  async function choose(choice: "essential" | "all") {
    setBusy(true);
    try {
      document.cookie = `${CONSENT_COOKIE}=${choice}; path=/; max-age=${60 * 60 * 24 * 365}; SameSite=Lax`;
      await fetch("/api/consent", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ consent: choice }) });
      window.dispatchEvent(new CustomEvent("deeb:consent", { detail: choice }));
    } finally {
      setBusy(false);
      setOpen(false);
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="false"
      aria-labelledby={titleId}
      data-consent-open={open ? "true" : "false"}
      className={cn(
        // sits above the mobile purchase bar on product pages (--bottom-bar-h, see globals.css)
        "fixed inset-x-3 z-[60] bottom-[calc(12px+var(--bottom-bar-h,0px)+env(safe-area-inset-bottom))] transition-all duration-500 sm:inset-x-auto sm:end-5 sm:bottom-[calc(20px+var(--bottom-bar-h,0px))] sm:max-w-md",
        open ? "translate-y-0 opacity-100" : "pointer-events-none translate-y-6 opacity-0",
      )}
      aria-hidden={!open}
      inert={!open}
    >
      <div className="card card-solid p-5 shadow-[var(--shadow-pop)]">
        <div className="flex items-start gap-3">
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-brand-500/15 text-brand-300">
            <Icon name="shield" />
          </span>
          <div>
            <h2 id={titleId} className="font-semibold">
              {dict.consent.title}
            </h2>
            <p className="mt-1 text-[13.5px] leading-relaxed text-fg-2">{dict.consent.body}</p>
          </div>
        </div>
        <div className="mt-4 flex flex-wrap items-center gap-2">
          <button type="button" className="btn btn-primary btn-sm" disabled={busy} onClick={() => choose("all")}>
            {dict.consent.all}
          </button>
          <button type="button" className="btn btn-secondary btn-sm" disabled={busy} onClick={() => choose("essential")}>
            {dict.consent.essential}
          </button>
          <Link href={withLocale(locale, "/privacy")} className="ms-auto text-xs text-fg-3 underline underline-offset-4 hover:text-brand-300">
            {dict.consent.learn}
          </Link>
        </div>
      </div>
    </div>
  );
}
