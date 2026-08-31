import type { Metadata } from "next";
import Link from "next/link";
import { and, eq, gt, isNull } from "drizzle-orm";
import { db } from "@/db";
import { authTokens, users } from "@/db/schema";
import { getDictionary } from "@/i18n";
import { isLocale, withLocale, type Locale } from "@/i18n/config";
import { audit, recordEvent } from "@/lib/audit";
import { sha256Hex } from "@/lib/auth/password";
import { getCurrentUser, getCurrentVisitor } from "@/lib/auth/session";
import { sendEmail, welcome } from "@/lib/email";
import { siteUrl } from "@/lib/utils";
import { AuthCard } from "@/components/site/auth/AuthCard";
import { VerifyNotice } from "@/components/site/account/VerifyNotice";
import { Icon } from "@/components/site/Icons";

type Params = Promise<{ locale: string }>;
type Search = Promise<Record<string, string | string[] | undefined>>;

const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { locale } = await params;
  const dict = await getDictionary(isLocale(locale) ? locale : "en");
  return { title: dict.auth.verifyTitle, robots: { index: false, follow: false } };
}

type Outcome = { state: "verified" | "already" | "invalid"; email?: string };

/**
 * Consumes a single-use verify token. Safe to hit repeatedly: the first request flips the
 * token to used (atomic UPDATE … WHERE used_at IS NULL) and the rest land on the friendly error state.
 */
async function consume(token: string, locale: Locale): Promise<Outcome> {
  if (token.length < 16 || token.length > 200) return { state: "invalid" };
  const id = sha256Hex(token);
  const now = new Date();
  const [used] = await db
    .update(authTokens)
    .set({ usedAt: now })
    .where(and(eq(authTokens.id, id), eq(authTokens.type, "verify"), isNull(authTokens.usedAt), gt(authTokens.expiresAt, now)))
    .returning({ userId: authTokens.userId });
  if (!used) return { state: "invalid" };

  const rows = await db.select({ id: users.id, email: users.email, name: users.name, emailVerifiedAt: users.emailVerifiedAt }).from(users).where(eq(users.id, used.userId)).limit(1);
  const user = rows[0];
  if (!user) return { state: "invalid" };
  if (user.emailVerifiedAt) return { state: "already", email: user.email };

  await db.update(users).set({ emailVerifiedAt: now, updatedAt: now }).where(eq(users.id, user.id));
  const visitor = await getCurrentVisitor().catch(() => null);
  await Promise.all([
    audit({ actorId: user.id, actorEmail: user.email, action: "email.verified", target: user.id }),
    recordEvent({ type: "admin_action", userId: user.id, visitorId: visitor?.id ?? null, meta: { action: "email_verified" } }),
  ]);
  // welcome mail is best-effort
  const mail = welcome({ locale, name: user.name, accountUrl: `${siteUrl()}${withLocale(locale, "/account")}` });
  sendEmail({ to: user.email, subject: mail.subject, html: mail.html, text: mail.text, tags: { type: "welcome" } }).catch(() => {});
  return { state: "verified", email: user.email };
}

export default async function VerifyPage({ params, searchParams }: { params: Params; searchParams: Search }) {
  const [{ locale: raw }, sp] = await Promise.all([params, searchParams]);
  const locale: Locale = isLocale(raw) ? raw : "en";
  const token = first(sp.token).slice(0, 200);
  const [dict, current] = await Promise.all([getDictionary(locale), getCurrentUser().catch(() => null)]);

  let outcome: Outcome = { state: "invalid" };
  if (token) {
    try {
      outcome = await consume(token, locale);
    } catch (e) {
      console.error("[verify] failed", e instanceof Error ? e.message : e);
      outcome = { state: "invalid" };
    }
  } else if (current?.emailVerifiedAt) {
    outcome = { state: "already", email: current.email };
  }

  const ok = outcome.state !== "invalid";
  const accountHref = withLocale(locale, "/account");
  const signInHref = `${withLocale(locale, "/signin")}?returnTo=${encodeURIComponent(accountHref)}`;

  return (
    <AuthCard
      title={ok ? dict.auth.verifySuccessTitle : dict.auth.verifyInvalidTitle}
      sub={ok ? (outcome.state === "already" ? dict.auth.verifyAlready : dict.auth.verifySuccessBody) : dict.auth.verifyInvalidBody}
      backHref={withLocale(locale, "/")}
      backLabel={dict.common.home}
    >
      <div className="flex flex-col items-center gap-5 text-center">
        <span
          className={
            ok
              ? "grid h-14 w-14 place-items-center rounded-full bg-success/15 text-success"
              : "grid h-14 w-14 place-items-center rounded-full bg-danger/12 text-danger"
          }
          aria-hidden="true"
        >
          <Icon name={ok ? "check" : "warn"} size={26} />
        </span>
        {ok ? (
          <Link href={current ? accountHref : signInHref} className="btn btn-primary w-full">
            <span className="sheen" aria-hidden="true" />
            {dict.auth.verifyGoAccount}
            <Icon name="arrow" size={16} className="rtl:-scale-x-100" />
          </Link>
        ) : current && !current.emailVerifiedAt ? (
          <div className="w-full text-start">
            <VerifyNotice email={current.email} compact />
          </div>
        ) : current ? (
          <Link href={accountHref} className="btn btn-secondary w-full">
            {dict.auth.verifyGoAccount}
          </Link>
        ) : (
          <Link href={signInHref} className="btn btn-secondary w-full">
            {dict.auth.verifySignInToResend}
          </Link>
        )}
      </div>
    </AuthCard>
  );
}
