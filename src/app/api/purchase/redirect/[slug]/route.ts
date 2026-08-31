import { NextResponse, type NextRequest } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { purchaseClicks, visitors } from "@/db/schema";
import { isLocale, withLocale, type Locale } from "@/i18n/config";
import { buildRedirectUrl, newClickId, parseUtm } from "@/lib/attribution";
import { recordEvent } from "@/lib/audit";
import { getCurrentUser, getCurrentVisitor } from "@/lib/auth/session";
import { getPublishedAddinRaw } from "@/lib/data/addins";
import { clientIp, rateLimit } from "@/lib/security";
import { getSiteSettings } from "@/lib/settings";
import { isHttpsUrl } from "@/lib/utils";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const slugRe = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const NO_STORE = { "cache-control": "no-store, max-age=0" };

/**
 * Tracked purchase redirect (PRD §10.2). The public CTA never links to the store directly:
 * this handler mints a click ID, records the click, appends attribution and 302s to the store.
 */
export async function GET(req: NextRequest, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const url = new URL(req.url);
  const rawLocale = url.searchParams.get("locale");
  const locale: Locale = isLocale(rawLocale) ? rawLocale : "en";
  const to = (path: string) => NextResponse.redirect(new URL(path, url.origin), { status: 302, headers: NO_STORE });
  const back = (reason: string) => to(`${withLocale(locale, `/addins/${slug}`)}?purchase=${reason}`);

  if (!slugRe.test(slug)) return to(withLocale(locale, "/addins"));

  const rl = await rateLimit(`redirect:${await clientIp()}`, 30, 60_000);
  if (!rl.allowed) return back("busy");

  let addin: Awaited<ReturnType<typeof getPublishedAddinRaw>> = null;
  try {
    addin = await getPublishedAddinRaw(slug);
  } catch (e) {
    console.error("[redirect] addin lookup failed", e instanceof Error ? e.message : e);
    return back("unavailable");
  }
  if (!addin || !addin.externalUrl || !isHttpsUrl(addin.externalUrl)) return back("unavailable");

  const [settings, user, visitor] = await Promise.all([getSiteSettings(), getCurrentUser().catch(() => null), getCurrentVisitor().catch(() => null)]);

  if (settings.commerce.requireSignInBeforePurchase && !user) {
    const returnTo = `${withLocale(locale, `/addins/${slug}`)}#buy`;
    return to(`${withLocale(locale, "/signin")}?returnTo=${encodeURIComponent(returnTo)}`);
  }

  const clickId = newClickId();
  const customerRef = user ? `u_${user.id}` : visitor ? visitor.key : "anon";
  let destination: string;
  try {
    destination = buildRedirectUrl({
      externalUrl: addin.externalUrl,
      slug: addin.slug,
      clickId,
      customerRef,
      email: settings.commerce.passEmailToStore ? (user?.email ?? null) : null,
    });
  } catch {
    return back("unavailable");
  }

  const utm = parseUtm(url.searchParams);
  const referrer = req.headers.get("referer");
  try {
    await db.insert(purchaseClicks).values({
      id: clickId,
      addinId: addin.id,
      visitorId: visitor?.id ?? null,
      userId: user?.id ?? null,
      destination,
      utm: utm ?? null,
      referrer,
    });
    await Promise.all([
      recordEvent({ type: "purchase_click", visitorId: visitor?.id ?? null, userId: user?.id ?? null, addinId: addin.id, clickId, referrer, utm: utm ?? null, meta: { locale } }),
      visitor
        ? db
            .update(visitors)
            .set({ lastSeenAt: new Date(), ...(utm ? { lastUtm: utm } : {}), ...(user && !visitor.userId ? { userId: user.id } : {}) })
            .where(eq(visitors.id, visitor.id))
        : Promise.resolve(),
    ]);
  } catch (e) {
    // never strand the buyer on a DB hiccup — the click ID still travels with the URL
    console.error("[redirect] click persist failed", e instanceof Error ? e.message : e);
  }

  return NextResponse.redirect(destination, { status: 302, headers: { ...NO_STORE, "referrer-policy": "strict-origin-when-cross-origin" } });
}
