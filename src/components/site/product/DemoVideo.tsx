"use client";
import { useState } from "react";
import { useDict, tpl } from "@/components/site/LocaleProvider";
import { Icon } from "@/components/site/Icons";
import { LogoMark } from "@/components/site/Logo";
import type { VideoInfo } from "./video";

/** Click-to-load embed: nothing from the video host is requested until the visitor opts in. */
export function DemoVideo({ video, title }: { video: VideoInfo; title: string }) {
  const dict = useDict();
  const [loaded, setLoaded] = useState(false);

  if (video.kind === "link") {
    return (
      <a href={video.href} target="_blank" rel="noopener noreferrer" className="btn btn-secondary">
        <Icon name="play" size={16} />
        {dict.product.watchDemo}
        <Icon name="arrow-up-right" size={14} className="rtl:-scale-x-100" />
      </a>
    );
  }

  return (
    <div className="card overflow-hidden p-1.5">
      <div className="relative aspect-video w-full overflow-hidden rounded-[calc(var(--radius-lg)-6px)] bg-surface-2">
        {loaded ? (
          <iframe
            src={video.embed}
            title={title}
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
            allowFullScreen
            referrerPolicy="strict-origin-when-cross-origin"
            className="absolute inset-0 h-full w-full"
          />
        ) : (
          <button type="button" onClick={() => setLoaded(true)} className="group absolute inset-0 grid place-items-center text-start" aria-label={dict.product.openVideo}>
            {video.poster ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={video.poster} alt="" className="absolute inset-0 h-full w-full object-cover opacity-70 transition-opacity group-hover:opacity-90" loading="lazy" />
            ) : (
              <div className="iso-grid absolute inset-0 grid place-items-center">
                <LogoMark size={120} className="opacity-30" />
              </div>
            )}
            <div aria-hidden="true" className="absolute inset-0 bg-gradient-to-t from-surface-0/90 via-surface-0/20 to-transparent" />
            <span className="relative grid h-20 w-20 place-items-center rounded-full bg-brand-500 text-[#180905] shadow-[var(--shadow-glow-hard)] transition-transform duration-300 group-hover:scale-105">
              <Icon name="play" size={30} className="ms-1" />
            </span>
            <span className="absolute inset-x-5 bottom-5 flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between">
              <span className="font-semibold text-fg">{dict.product.loadVideo}</span>
              <span className="text-[12.5px] text-fg-3">{tpl(dict.product.videoPrivacy, { host: video.host })}</span>
            </span>
          </button>
        )}
      </div>
    </div>
  );
}
