import Link from "next/link";
import type { ReactNode } from "react";
import { LogoMark } from "@/components/site/Logo";
import { Reveal } from "@/components/motion/Reveal";
import { Icon } from "@/components/site/Icons";

/**
 * Centered glass shell for identity pages: mark → title → sub → form → footer link.
 * Server component; forms inside are client islands.
 */
export function AuthCard({
  title,
  sub,
  notice,
  children,
  footer,
  backHref,
  backLabel,
}: {
  title: string;
  sub?: string;
  notice?: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
  backHref?: string;
  backLabel?: string;
}) {
  return (
    <section className="relative flex min-h-[calc(100svh-var(--header-h))] items-center py-12 sm:py-16">
      <div className="iso-grid pointer-events-none absolute inset-0 opacity-70" aria-hidden="true" />
      <div className="container-x relative">
        <Reveal className="mx-auto w-full max-w-[440px]">
          <div className="card card-sheen p-6 sm:p-9">
            <div className="flex flex-col items-center text-center">
              <span className="grid h-16 w-16 place-items-center rounded-2xl border border-[var(--line-2)] bg-surface-2/70 shadow-[var(--shadow-glow)]">
                <LogoMark size={44} />
              </span>
              <h1 className="h-display mt-5 text-[28px] sm:text-[32px]">{title}</h1>
              {sub ? <p className="mt-2 max-w-[34ch] text-[14.5px] leading-relaxed text-fg-2">{sub}</p> : null}
            </div>
            {notice ? <div className="mt-6">{notice}</div> : null}
            <div className="mt-7">{children}</div>
            {footer ? <div className="mt-7 border-t border-[var(--line-1)] pt-5 text-center text-[13.5px] text-fg-2">{footer}</div> : null}
          </div>
          {backHref && backLabel ? (
            <p className="mt-5 text-center">
              <Link href={backHref} className="inline-flex items-center gap-1.5 text-[13.5px] text-fg-3 transition hover:text-brand-300">
                <Icon name="arrow" size={14} className="rotate-180 rtl:-scale-x-100" />
                {backLabel}
              </Link>
            </p>
          ) : null}
        </Reveal>
      </div>
    </section>
  );
}
