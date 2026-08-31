"use client";
import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";
import { readConsent } from "./ConsentBanner";

/**
 * Optional analytics (page_view / addin_view) — sent ONLY when consent === "all".
 * Essential events (signup, purchase_click, …) are recorded server-side and never depend on this.
 */
export function Tracker({ addinSlug }: { addinSlug?: string }) {
  const pathname = usePathname();
  const last = useRef<string>("");

  useEffect(() => {
    const send = () => {
      if (readConsent() !== "all") return;
      const key = `${pathname}|${addinSlug ?? ""}`;
      if (last.current === key) return;
      last.current = key;
      const params = new URLSearchParams(window.location.search);
      const body = JSON.stringify({
        type: addinSlug ? "addin_view" : "page_view",
        path: pathname,
        addinSlug,
        referrer: document.referrer || null,
        utm: {
          source: params.get("utm_source") || undefined,
          medium: params.get("utm_medium") || undefined,
          campaign: params.get("utm_campaign") || undefined,
        },
      });
      if (navigator.sendBeacon) navigator.sendBeacon("/api/events", new Blob([body], { type: "application/json" }));
      else fetch("/api/events", { method: "POST", headers: { "content-type": "application/json" }, body, keepalive: true }).catch(() => {});
    };
    send();
    window.addEventListener("deeb:consent", send);
    return () => window.removeEventListener("deeb:consent", send);
  }, [pathname, addinSlug]);

  return null;
}
