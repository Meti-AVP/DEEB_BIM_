import "server-only";
import { and, eq, isNull } from "drizzle-orm";
import { db } from "@/db";
import { authTokens } from "@/db/schema";
import { withLocale, type Locale } from "@/i18n/config";
import { randomToken, sha256Hex } from "@/lib/auth/password";
import { siteUrl } from "@/lib/utils";
import { sendEmail } from "./provider";
import { verifyEmail } from "./templates";

export const VERIFY_TTL_MS = 24 * 60 * 60 * 1000;

/** Creates a fresh single-use verify token (older unused ones are invalidated) and returns the absolute link. */
export async function issueVerificationLink(userId: string, locale: Locale): Promise<string> {
  const token = randomToken(32);
  await db
    .update(authTokens)
    .set({ usedAt: new Date() })
    .where(and(eq(authTokens.userId, userId), eq(authTokens.type, "verify"), isNull(authTokens.usedAt)));
  await db.insert(authTokens).values({ id: sha256Hex(token), userId, type: "verify", expiresAt: new Date(Date.now() + VERIFY_TTL_MS) });
  return `${siteUrl()}${withLocale(locale, "/verify")}?token=${encodeURIComponent(token)}`;
}

/** Best-effort: never throws. Returns whether a message was accepted by the provider. */
export async function sendVerificationEmail(user: { id: string; email: string; name: string }, locale: Locale): Promise<boolean> {
  try {
    const link = await issueVerificationLink(user.id, locale);
    const mail = verifyEmail({ locale, name: user.name, link });
    const res = await sendEmail({ to: user.email, subject: mail.subject, html: mail.html, text: mail.text, tags: { type: "verify" } });
    if (!res.ok) console.error("[verify] email not sent:", res.error ?? res.provider);
    return res.ok;
  } catch (e) {
    console.error("[verify] failed to issue verification email", e instanceof Error ? e.message : e);
    return false;
  }
}
