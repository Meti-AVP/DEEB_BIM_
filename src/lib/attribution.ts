import { randomBytes } from "node:crypto";
import type { Utm } from "@/db/schema";

export function newClickId(): string {
  return `dbclk_${randomBytes(12).toString("base64url")}`;
}

export function parseUtm(params: URLSearchParams | Record<string, string | string[] | undefined>): Utm | undefined {
  const get = (k: string) => {
    if (params instanceof URLSearchParams) return params.get(k) || undefined;
    const v = params[k];
    return Array.isArray(v) ? v[0] : v;
  };
  const utm: Utm = {
    source: get("utm_source"),
    medium: get("utm_medium"),
    campaign: get("utm_campaign"),
    term: get("utm_term"),
    content: get("utm_content"),
  };
  return Object.values(utm).some(Boolean) ? utm : undefined;
}

export function isLemonSqueezy(url: URL): boolean {
  return /(^|\.)lemonsqueezy\.com$/i.test(url.hostname);
}

/**
 * Build the outbound store URL with approved attribution parameters (PRD §10.2).
 * For Lemon Squeezy we also pass checkout custom data so the click ID & slug come back in the webhook.
 */
export function buildRedirectUrl(opts: {
  externalUrl: string;
  slug: string;
  clickId: string;
  customerRef: string;
  email?: string | null;
}): string {
  const url = new URL(opts.externalUrl);
  url.searchParams.set("utm_source", "deeb_bim");
  url.searchParams.set("utm_medium", "showcase_website");
  url.searchParams.set("utm_campaign", opts.slug);
  url.searchParams.set("deeb_click_id", opts.clickId);
  url.searchParams.set("deeb_customer_ref", opts.customerRef);
  if (isLemonSqueezy(url)) {
    url.searchParams.set("checkout[custom][deeb_click_id]", opts.clickId);
    url.searchParams.set("checkout[custom][addin_slug]", opts.slug);
    url.searchParams.set("checkout[custom][deeb_customer_ref]", opts.customerRef);
    if (opts.email) url.searchParams.set("checkout[email]", opts.email);
  }
  return url.toString();
}
