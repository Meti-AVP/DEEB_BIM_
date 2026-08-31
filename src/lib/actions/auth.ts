"use server";
import { and, eq, gt, isNull } from "drizzle-orm";
import { redirect } from "next/navigation";
import { db } from "@/db";
import { authTokens, users } from "@/db/schema";
import { isLocale, withLocale, type Locale } from "@/i18n/config";
import { recordEvent } from "@/lib/audit";
import { hashPassword, randomToken, sha256Hex, verifyPassword } from "@/lib/auth/password";
import { createSession, getCurrentVisitor, revokeAllSessions } from "@/lib/auth/session";
import { resetPassword, sendEmail } from "@/lib/email";
import { sendVerificationEmail } from "@/lib/email/verification";
import { clientIp, overLimit, rateLimit } from "@/lib/security";
import { normalizeEmail, siteUrl } from "@/lib/utils";
import { fieldErrors, loginSchema, passwordSchema, registerSchema, emailSchema } from "@/lib/validation";
import { z } from "zod";

/**
 * Error codes are dictionary keys under `dict.auth` — actions stay locale-agnostic and
 * the client resolves them to text. Never leak whether an email exists (except on register).
 */
export type AuthCode =
  | "invalidEmail"
  | "nameTooShort"
  | "weakPassword"
  | "passwordRequired"
  | "mustAccept"
  | "emailTaken"
  | "invalid"
  | "tooMany"
  | "genericError"
  | "resetInvalid"
  | "forgotSent";

export type AuthState = {
  ok?: boolean;
  /** form-level message code */
  message?: AuthCode;
  /** field-level codes keyed by input name */
  fields?: Record<string, AuthCode>;
};

const RESET_TTL_MS = 60 * 60 * 1000;
const LOGIN_FAIL_LIMIT = 10;
const LOGIN_FAIL_WINDOW_MS = 15 * 60 * 1000;

function localeOf(fd: FormData): Locale {
  const raw = String(fd.get("locale") || "en");
  return isLocale(raw) ? raw : "en";
}

/** Only allow same-site relative paths (no protocol-relative, no backslash tricks). */
async function safeReturnTo(locale: Locale, raw: unknown, fallback: string): Promise<string> {
  const v = typeof raw === "string" ? raw.trim() : "";
  if (!v || !v.startsWith("/") || v.startsWith("//") || v.includes("\\") || /[\u0000-\u001f\s]/.test(v)) return fallback;
  return withLocale(locale, v);
}

function mapFields(errs: Record<string, string>, kind: "register" | "login"): Record<string, AuthCode> {
  const out: Record<string, AuthCode> = {};
  for (const key of Object.keys(errs)) {
    if (key === "email") out.email = "invalidEmail";
    else if (key === "password") out.password = kind === "login" ? "passwordRequired" : "weakPassword";
    else if (key === "name") out.name = "nameTooShort";
    else if (key === "accept") out.accept = "mustAccept";
  }
  return out;
}

/* ───────────────────────── register ───────────────────────── */
export async function registerAction(_prev: AuthState, formData: FormData): Promise<AuthState> {
  const locale = localeOf(formData);
  const parsed = registerSchema.safeParse({
    name: formData.get("name"),
    email: formData.get("email"),
    password: formData.get("password"),
    company: formData.get("company") ?? "",
    discipline: formData.get("discipline") ?? "",
    accept: formData.get("accept") ?? "",
    returnTo: formData.get("returnTo") ?? undefined,
  });
  if (!parsed.success) return { fields: mapFields(fieldErrors(parsed.error), "register") };
  const data = parsed.data;
  const emailNormalized = normalizeEmail(data.email);

  const ip = await clientIp();
  const [byIp, byEmail] = await Promise.all([rateLimit(`register:${ip}`, 10, 60_000), rateLimit(`register:email:${emailNormalized}`, 5, 60_000)]);
  if (!byIp.allowed || !byEmail.allowed) return { message: "tooMany" };

  try {
    const dup = await db.select({ id: users.id }).from(users).where(eq(users.emailNormalized, emailNormalized)).limit(1);
    if (dup[0]) return { fields: { email: "emailTaken" } };

    const passwordHash = await hashPassword(data.password);
    const [user] = await db
      .insert(users)
      .values({
        name: data.name,
        email: data.email.trim(),
        emailNormalized,
        passwordHash,
        role: "customer",
        company: data.company || null,
        discipline: data.discipline || null,
        lastLoginAt: new Date(),
      })
      .onConflictDoNothing({ target: users.emailNormalized })
      .returning({ id: users.id });
    if (!user) return { fields: { email: "emailTaken" } };

    const visitor = await getCurrentVisitor();
    await createSession(user.id);
    await recordEvent({ type: "signup", userId: user.id, visitorId: visitor?.id ?? null, meta: { locale } });
    // verification mail is best-effort: a mail outage must never block sign-up
    await sendVerificationEmail({ id: user.id, email: data.email.trim(), name: data.name }, locale);
  } catch (e) {
    console.error("[register] failed", e instanceof Error ? e.message : e);
    return { message: "genericError" };
  }

  redirect(await safeReturnTo(locale, data.returnTo, withLocale(locale, "/account")));
}

/* ───────────────────────── login ───────────────────────── */
export async function loginAction(_prev: AuthState, formData: FormData): Promise<AuthState> {
  const locale = localeOf(formData);
  const parsed = loginSchema.safeParse({
    email: formData.get("email"),
    password: formData.get("password"),
    returnTo: formData.get("returnTo") ?? undefined,
  });
  if (!parsed.success) return { fields: mapFields(fieldErrors(parsed.error), "login") };
  const { email, password, returnTo } = parsed.data;
  const emailNormalized = normalizeEmail(email);

  const ip = await clientIp();
  const failClosed = { failClosed: true };
  const [byIp, byEmail, lockedOut] = await Promise.all([
    rateLimit(`login:${ip}`, 20, 60_000, failClosed),
    rateLimit(`login:email:${emailNormalized}`, 8, 60_000, failClosed),
    // failure-only counter: 10 wrong passwords per account per 15 minutes (any IP)
    overLimit(`login:fail:${emailNormalized}`, LOGIN_FAIL_LIMIT, LOGIN_FAIL_WINDOW_MS, failClosed),
  ]);
  if (!byIp.allowed || !byEmail.allowed || lockedOut) return { message: "tooMany" };

  let destination: string;
  try {
    const rows = await db
      .select({ id: users.id, role: users.role, passwordHash: users.passwordHash })
      .from(users)
      .where(eq(users.emailNormalized, emailNormalized))
      .limit(1);
    const user = rows[0];
    const visitor = await getCurrentVisitor();
    const valid = user ? await verifyPassword(password, user.passwordHash) : false;
    if (!user || !valid) {
      await Promise.all([
        rateLimit(`login:fail:${emailNormalized}`, LOGIN_FAIL_LIMIT, LOGIN_FAIL_WINDOW_MS),
        recordEvent({ type: "signin_failed", userId: user?.id ?? null, visitorId: visitor?.id ?? null }),
      ]);
      return { message: "invalid" };
    }
    await createSession(user.id);
    await db.update(users).set({ lastLoginAt: new Date() }).where(eq(users.id, user.id));
    await recordEvent({ type: "signin", userId: user.id, visitorId: visitor?.id ?? null });
    const fallback = withLocale(locale, user.role === "admin" ? "/admin" : "/account");
    destination = await safeReturnTo(locale, returnTo, fallback);
  } catch (e) {
    console.error("[login] failed", e instanceof Error ? e.message : e);
    return { message: "genericError" };
  }
  redirect(destination);
}

/* ───────────────────────── forgot ───────────────────────── */
export async function forgotAction(_prev: AuthState, formData: FormData): Promise<AuthState> {
  const locale = localeOf(formData);
  const parsed = emailSchema.safeParse(formData.get("email"));
  if (!parsed.success) return { fields: { email: "invalidEmail" } };
  const emailNormalized = normalizeEmail(parsed.data);

  const ip = await clientIp();
  const [byPair, byIp, byEmail] = await Promise.all([
    rateLimit(`forgot:${ip}:${emailNormalized}`, 5, 10 * 60_000, { failClosed: true }),
    rateLimit(`forgot:ip:${ip}`, 10, 10 * 60_000, { failClosed: true }), // one IP cannot mail-bomb many users
    rateLimit(`forgot:email:${emailNormalized}`, 3, 60 * 60_000, { failClosed: true }), // one inbox cannot be flooded from many IPs
  ]);
  if (!byPair.allowed || !byIp.allowed || !byEmail.allowed) return { message: "tooMany" };

  try {
    const rows = await db.select({ id: users.id, email: users.email, name: users.name }).from(users).where(eq(users.emailNormalized, emailNormalized)).limit(1);
    const user = rows[0];
    if (user) {
      const token = randomToken(32);
      // a new request supersedes any outstanding reset link for this user
      await db
        .update(authTokens)
        .set({ usedAt: new Date() })
        .where(and(eq(authTokens.userId, user.id), eq(authTokens.type, "reset"), isNull(authTokens.usedAt)));
      await db.insert(authTokens).values({ id: sha256Hex(token), userId: user.id, type: "reset", expiresAt: new Date(Date.now() + RESET_TTL_MS) });
      const link = `${siteUrl()}${withLocale(locale, "/reset")}?token=${encodeURIComponent(token)}`;
      const mail = resetPassword({ locale, name: user.name, link, expiresMinutes: RESET_TTL_MS / 60_000 });
      const sent = await sendEmail({ to: user.email, subject: mail.subject, html: mail.html, text: mail.text, tags: { type: "reset" } });
      if (!sent.ok) console.error("[forgot] reset email not sent:", sent.error ?? sent.provider);
    }
  } catch (e) {
    console.error("[forgot] failed", e instanceof Error ? e.message : e);
    // still return the neutral message — never enumerate
  }
  return { ok: true, message: "forgotSent" };
}

/* ───────────────────────── reset ───────────────────────── */
const resetSchema = z.object({ token: z.string().min(16).max(200), password: passwordSchema });

export async function resetAction(_prev: AuthState, formData: FormData): Promise<AuthState> {
  const locale = localeOf(formData);
  const parsed = resetSchema.safeParse({ token: formData.get("token"), password: formData.get("password") });
  if (!parsed.success) {
    const errs = fieldErrors(parsed.error);
    if (errs.password) return { fields: { password: "weakPassword" } };
    return { message: "resetInvalid" };
  }
  const ip = await clientIp();
  const rl = await rateLimit(`reset:${ip}`, 10, 10 * 60_000, { failClosed: true });
  if (!rl.allowed) return { message: "tooMany" };

  try {
    const id = sha256Hex(parsed.data.token);
    const rows = await db
      .select({ id: authTokens.id, userId: authTokens.userId })
      .from(authTokens)
      .where(and(eq(authTokens.id, id), eq(authTokens.type, "reset"), isNull(authTokens.usedAt), gt(authTokens.expiresAt, new Date())))
      .limit(1);
    const tok = rows[0];
    if (!tok) return { message: "resetInvalid" };

    const passwordHash = await hashPassword(parsed.data.password);
    const [used] = await db
      .update(authTokens)
      .set({ usedAt: new Date() })
      .where(and(eq(authTokens.id, tok.id), isNull(authTokens.usedAt)))
      .returning({ id: authTokens.id });
    if (!used) return { message: "resetInvalid" }; // raced
    await db.update(users).set({ passwordHash, updatedAt: new Date() }).where(eq(users.id, tok.userId));
    // every other outstanding reset link for this user dies with the password change
    await db
      .update(authTokens)
      .set({ usedAt: new Date() })
      .where(and(eq(authTokens.userId, tok.userId), eq(authTokens.type, "reset"), isNull(authTokens.usedAt)));
    await revokeAllSessions(tok.userId);
  } catch (e) {
    console.error("[reset] failed", e instanceof Error ? e.message : e);
    return { message: "genericError" };
  }
  redirect(`${withLocale(locale, "/signin")}?reset=1`);
}
