import { NextResponse, type NextRequest } from "next/server";
import { isLocale, withLocale, type Locale } from "@/i18n/config";
import { buildAuthorizeUrl, getGoogleConfig, newTx, safeReturnTo, setTxCookie } from "@/lib/auth/google";
import { clientIp, rateLimit } from "@/lib/security";
import { siteUrl } from "@/lib/utils";

export const dynamic = "force-dynamic";

/** GET /api/auth/google?locale=en&returnTo=/en/account → redirect to Google (PKCE + state + nonce). */
export async function GET(req: NextRequest) {
  const sp = req.nextUrl.searchParams;
  const rawLocale = sp.get("locale") ?? "en";
  const locale: Locale = isLocale(rawLocale) ? rawLocale : "en";
  const base = siteUrl();
  const fail = (code: "unavailable" | "failed") => NextResponse.redirect(`${base}${withLocale(locale, "/signin")}?oauth=${code}`, 303);

  const cfg = getGoogleConfig();
  if (!cfg) return fail("unavailable");

  const rl = await rateLimit(`oauth:start:${await clientIp()}`, 30, 10 * 60_000, { failClosed: true });
  if (!rl.allowed) return fail("failed");

  const tx = newTx(locale, safeReturnTo(sp.get("returnTo")));
  await setTxCookie(tx);
  return NextResponse.redirect(buildAuthorizeUrl(cfg, tx), 303);
}
