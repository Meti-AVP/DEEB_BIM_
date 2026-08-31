import { NextResponse, type NextRequest } from "next/server";
import { cookies } from "next/headers";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { users } from "@/db/schema";
import { withLocale, type Locale } from "@/i18n/config";
import { audit, recordEvent } from "@/lib/audit";
import {
  clearTxCookie,
  exchangeCode,
  getGoogleConfig,
  GoogleAuthError,
  OAUTH_COOKIE,
  openTx,
  safeEqual,
  type GoogleIdentity,
} from "@/lib/auth/google";
import { hashPassword, randomToken } from "@/lib/auth/password";
import { createSession, getCurrentVisitor } from "@/lib/auth/session";
import { clientIp, rateLimit } from "@/lib/security";
import { normalizeEmail, siteUrl } from "@/lib/utils";

export const dynamic = "force-dynamic";

/** Find-or-create the local user for a verified Google identity. */
async function resolveUser(g: GoogleIdentity): Promise<{ id: string; created: boolean; linked: boolean }> {
  const now = new Date();
  const bySub = await db.select({ id: users.id, avatarUrl: users.avatarUrl }).from(users).where(eq(users.googleSub, g.sub)).limit(1);
  if (bySub[0]) {
    await db
      .update(users)
      .set({ lastLoginAt: now, updatedAt: now, avatarUrl: g.picture ?? bySub[0].avatarUrl })
      .where(eq(users.id, bySub[0].id));
    return { id: bySub[0].id, created: false, linked: false };
  }

  const emailNormalized = normalizeEmail(g.email);
  const byEmail = await db
    .select({ id: users.id, emailVerifiedAt: users.emailVerifiedAt, avatarUrl: users.avatarUrl })
    .from(users)
    .where(eq(users.emailNormalized, emailNormalized))
    .limit(1);
  if (byEmail[0]) {
    // Link: Google verified this address, so the existing (password) account is claimed by it. authProvider is kept.
    await db
      .update(users)
      .set({
        googleSub: g.sub,
        avatarUrl: byEmail[0].avatarUrl ?? g.picture,
        emailVerifiedAt: byEmail[0].emailVerifiedAt ?? now,
        lastLoginAt: now,
        updatedAt: now,
      })
      .where(eq(users.id, byEmail[0].id));
    return { id: byEmail[0].id, created: false, linked: true };
  }

  const [created] = await db
    .insert(users)
    .values({
      name: g.name,
      email: g.email,
      emailNormalized,
      passwordHash: await hashPassword(randomToken(32)), // unusable until the user runs "forgot password"
      role: "customer",
      emailVerifiedAt: now,
      googleSub: g.sub,
      avatarUrl: g.picture,
      authProvider: "google",
      lastLoginAt: now,
    })
    .onConflictDoNothing({ target: users.emailNormalized })
    .returning({ id: users.id });
  if (created) return { id: created.id, created: true, linked: false };

  // lost a race with a concurrent registration → link instead
  const again = await db.select({ id: users.id }).from(users).where(eq(users.emailNormalized, emailNormalized)).limit(1);
  if (!again[0]) throw new GoogleAuthError("user_race");
  await db.update(users).set({ googleSub: g.sub, lastLoginAt: now, updatedAt: now }).where(eq(users.id, again[0].id));
  return { id: again[0].id, created: false, linked: true };
}

/** GET /api/auth/google/callback?code&state — completes the flow, signs the user in, redirects. */
export async function GET(req: NextRequest) {
  const base = siteUrl();
  const jar = await cookies();
  const tx = openTx(jar.get(OAUTH_COOKIE)?.value);
  const locale: Locale = tx?.locale ?? "en";
  const fail = async (reason: string) => {
    console.warn("[oauth:google] rejected:", reason);
    await clearTxCookie();
    return NextResponse.redirect(`${base}${withLocale(locale, "/signin")}?oauth=failed`, 303);
  };

  const rl = await rateLimit(`oauth:cb:${await clientIp()}`, 30, 10 * 60_000, { failClosed: true });
  if (!rl.allowed) return fail("rate_limited");

  const cfg = getGoogleConfig();
  if (!cfg) return fail("not_configured");
  if (!tx) return fail("tx_missing_or_invalid");

  const sp = req.nextUrl.searchParams;
  const providerError = sp.get("error");
  if (providerError) return fail(`provider_${providerError}`.slice(0, 80));
  const code = sp.get("code") ?? "";
  const state = sp.get("state") ?? "";
  if (!code || code.length > 2048) return fail("code_missing");
  if (!state || !safeEqual(state, tx.state)) return fail("state_mismatch");

  try {
    const identity = await exchangeCode(cfg, code, tx);
    const { id, created, linked } = await resolveUser(identity);
    const visitor = await getCurrentVisitor();
    await createSession(id);
    await recordEvent({
      type: created ? "signup" : "signin",
      userId: id,
      visitorId: visitor?.id ?? null,
      meta: { provider: "google", locale, linked },
    });
    if (created) await audit({ actorId: id, actorEmail: identity.email, action: "user.signup", target: id, meta: { provider: "google" } });
    else if (linked) await audit({ actorId: id, actorEmail: identity.email, action: "user.link_google", target: id });
    await clearTxCookie();
    const dest = tx.returnTo ? withLocale(locale, tx.returnTo) : withLocale(locale, "/account");
    return NextResponse.redirect(`${base}${dest}`, 303);
  } catch (e) {
    const reason = e instanceof GoogleAuthError ? e.reason : e instanceof Error ? e.name : "unknown";
    return fail(reason);
  }
}
