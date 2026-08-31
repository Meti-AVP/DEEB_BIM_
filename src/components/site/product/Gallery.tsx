"use client";
import Image from "next/image";
import { useCallback, useEffect, useRef, useState } from "react";
import { useDict, tpl } from "@/components/site/LocaleProvider";
import { Icon } from "@/components/site/Icons";
import { isOptimizableImage } from "@/components/site/catalog/imageSrc";

type Item = { url: string; alt?: string };

/** Screenshot grid with a lightweight, keyboard-accessible lightbox. */
export function Gallery({ items, name }: { items: Item[]; name: string }) {
  const dict = useDict();
  const [open, setOpen] = useState<number | null>(null);
  const lastFocus = useRef<HTMLElement | null>(null);
  const closeBtn = useRef<HTMLButtonElement>(null);
  const dialogRef = useRef<HTMLDivElement>(null);

  const close = useCallback(() => {
    setOpen(null);
    lastFocus.current?.focus();
  }, []);
  const step = useCallback(
    (dir: 1 | -1) => setOpen((i) => (i === null ? i : (i + dir + items.length) % items.length)),
    [items.length],
  );

  useEffect(() => {
    if (open === null) return;
    // arrow keys follow the on-screen arrows: in RTL "next" sits on the visual left
    const rtl = document.documentElement.dir === "rtl";
    const focusables = () =>
      Array.from(dialogRef.current?.querySelectorAll<HTMLElement>('button:not([disabled]), a[href], [tabindex]:not([tabindex="-1"])') ?? []).filter((el) => el.offsetParent !== null);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") close();
      else if (e.key === "ArrowRight") step(rtl ? -1 : 1);
      else if (e.key === "ArrowLeft") step(rtl ? 1 : -1);
      else if (e.key === "Tab") {
        const list = focusables();
        if (!list.length) return;
        const first = list[0];
        const last = list[list.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && (document.activeElement === last || !dialogRef.current?.contains(document.activeElement))) {
          e.preventDefault();
          first.focus();
        }
      }
    };
    window.addEventListener("keydown", onKey);
    document.documentElement.style.overflow = "hidden";
    // the page behind the lightbox is inert while it is open
    const behind = Array.from(document.body.children).filter((el) => el !== dialogRef.current && !el.contains(dialogRef.current));
    behind.forEach((el) => el.setAttribute("inert", ""));
    const raf = requestAnimationFrame(() => closeBtn.current?.focus());
    return () => {
      window.removeEventListener("keydown", onKey);
      document.documentElement.style.overflow = "";
      behind.forEach((el) => el.removeAttribute("inert"));
      cancelAnimationFrame(raf);
    };
  }, [open, close, step]);

  const current = open !== null ? items[open] : null;

  return (
    <>
      <ul className="grid gap-4 sm:grid-cols-2" role="list">
        {items.map((it, i) => (
          <li key={`${it.url}-${i}`}>
            <button
              type="button"
              className="card card-hover group relative block aspect-[16/10] w-full overflow-hidden text-start"
              aria-label={tpl(dict.product.openImage, { n: i + 1 })}
              onClick={(e) => {
                lastFocus.current = e.currentTarget;
                setOpen(i);
              }}
            >
              <Image
                src={it.url}
                alt={it.alt || `${name} — ${i + 1}`}
                fill
                sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 400px"
                className="object-cover transition-transform duration-700 ease-[var(--ease-expo)] group-hover:scale-[1.03]"
                unoptimized={!isOptimizableImage(it.url)}
              />
              <span aria-hidden="true" className="absolute inset-0 bg-gradient-to-t from-surface-0/60 to-transparent opacity-0 transition-opacity group-hover:opacity-100" />
              <span aria-hidden="true" className="absolute end-3 bottom-3 grid h-9 w-9 place-items-center rounded-lg bg-surface-0/70 text-fg opacity-0 backdrop-blur transition-opacity group-hover:opacity-100">
                <Icon name="eye" size={16} />
              </span>
            </button>
          </li>
        ))}
      </ul>

      {current ? (
        <div
          ref={dialogRef}
          role="dialog"
          aria-modal="true"
          aria-label={current.alt || name}
          className="fixed inset-0 z-[90] flex flex-col bg-surface-0/92 backdrop-blur-md"
          onClick={(e) => {
            if (e.target === e.currentTarget) close();
          }}
        >
          <div className="flex items-center justify-between gap-3 px-4 py-3 sm:px-6">
            <span className="text-[13px] text-fg-2 tnum">{tpl(dict.product.imageCounter, { n: (open ?? 0) + 1, total: items.length })}</span>
            <button ref={closeBtn} type="button" className="btn btn-secondary btn-icon" onClick={close} aria-label={dict.product.closeLightbox}>
              <Icon name="close" size={18} />
            </button>
          </div>
          <div className="relative flex-1 px-4 pb-6 sm:px-16">
            <div className="relative h-full w-full">
              <Image
                key={current.url}
                src={current.url}
                alt={current.alt || name}
                fill
                sizes="100vw"
                className="object-contain"
                unoptimized={!isOptimizableImage(current.url)}
                priority
              />
            </div>
            {items.length > 1 ? (
              <>
                <button type="button" className="btn btn-secondary btn-icon absolute start-2 top-1/2 -translate-y-1/2 sm:start-4" onClick={() => step(-1)} aria-label={dict.product.prevImage}>
                  <Icon name="chevron-right" size={18} className="rotate-180 rtl:rotate-0" />
                </button>
                <button type="button" className="btn btn-secondary btn-icon absolute end-2 top-1/2 -translate-y-1/2 sm:end-4" onClick={() => step(1)} aria-label={dict.product.nextImage}>
                  <Icon name="chevron-right" size={18} className="rtl:rotate-180" />
                </button>
              </>
            ) : null}
          </div>
          {current.alt ? <p className="px-4 pb-5 text-center text-[13.5px] text-fg-2 sm:px-6">{current.alt}</p> : null}
        </div>
      ) : null}
    </>
  );
}
