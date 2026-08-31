"use server";
import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "@/db";
import { users } from "@/db/schema";
import { isLocale, withLocale, type Locale } from "@/i18n/config";
import { audit } from "@/lib/audit";
import { hashPassword, verifyPassword } from "@/lib/auth/password";
import { createSession, getCurrentUser, revokeAllSessions } from "@/lib/auth/session";
import { sendVerificationEmail } from "@/lib/email/verification";
import { clientIp, rateLimit } from "@/lib/security";
import { changePasswordSchema, fieldErrors, profileSchema } from "@/lib/validation";

/** Codes are keys under `dict.account` (resolved on the client). */
export type AccountCode =
  | "profileSaved"
  | "passwordChanged"
  | "wrongPassword"
  | "deleteRequested"
  | "nameShort"
  | "genericError"
  | "weakPassword"
  | "tooMany"
  | "verificationSent"
  | "alreadyVerified";

export type AccountState = {
  ok?: boolean;
  message?: AccountCode;
  fields?: Record<string, AccountCode>;
};

function localeOf(fd: FormData): Locale {
  const raw = String(fd.get("locale") || "en");
  return isLocale(raw) ? raw : "en";
}

async function requireOrRedirect(locale: Locale) {
  const user = await getCurrentUser();
  if (!user) redirect(`${withLocale(locale, "/signin")}?returnTo=${encodeURIComponent(withLocale(locale, "/account"))}`);
  return user;
}

export async function updateProfileAction(_prev: AccountState, formData: FormData): Promise<AccountState> {
  const locale = localeOf(formData);
  const user = await requireOrRedirect(locale);
  const parsed = profileSchema.safeParse({
    name: formData.get("name"),
    company: formData.get("company") ?? "",
    discipline: formData.get("discipline") ?? "",
  });
  if (!parsed.success) {
    const errs = fieldErrors(parsed.error);
    const fields: Record<string, AccountCode> = {};
    if (errs.name) fields.name = "nameShort";
    if (errs.company || errs.discipline) fields[errs.company ? "company" : "discipline"] = "genericError";
    return { fields };
  }
  try {
    await db
      .update(users)
      .set({ name: parsed.data.name, company: parsed.data.company || null, discipline: parsed.data.discipline || null, updatedAt: new Date() })
      .where(eq(users.id, user.id));
    await audit({ actorId: user.id, actorEmail: user.email, action: "profile.update", target: user.id });
  } catch (e) {
    console.error("[profile] failed", e instanceof Error ? e.message : e);
    return { message: "genericError" };
  }
  revalidatePath(`/${locale}/account`, "page");
  return { ok: true, message: "profileSaved" };
}

export async function changePasswordAction(_prev: AccountState, formData: FormData): Promise<AccountState> {
  const locale = localeOf(formData);
  const user = await requireOrRedirect(locale);
  const parsed = changePasswordSchema.safeParse({ current: formData.get("current"), next: formData.get("next") });
  if (!parsed.success) {
    const errs = fieldErrors(parsed.error);
    const fields: Record<string, AccountCode> = {};
    if (errs.current) fields.current = "wrongPassword";
    if (errs.next) fields.next = "weakPassword";
    return { fields };
  }
  const rl = await rateLimit(`pwchange:${user.id}:${await clientIp()}`, 5, 10 * 60_000);
  if (!rl.allowed) return { message: "tooMany" };
  try {
    const rows = await db.select({ passwordHash: users.passwordHash }).from(users).where(eq(users.id, user.id)).limit(1);
    const stored = rows[0]?.passwordHash;
    if (!stored || !(await verifyPassword(parsed.data.current, stored))) {
      await audit({ actorId: user.id, actorEmail: user.email, action: "password.change", target: user.id, outcome: "denied" });
      return { fields: { current: "wrongPassword" } };
    }
    const passwordHash = await hashPassword(parsed.data.next);
    await db.update(users).set({ passwordHash, updatedAt: new Date() }).where(eq(users.id, user.id));
    // sign out every other device, then re-issue a fresh session for this one
    await revokeAllSessions(user.id);
    await createSession(user.id);
    await audit({ actorId: user.id, actorEmail: user.email, action: "password.change", target: user.id });
  } catch (e) {
    console.error("[password] failed", e instanceof Error ? e.message : e);
    return { message: "genericError" };
  }
  return { ok: true, message: "passwordChanged" };
}

/**
 * Re-sends the verification link to the signed-in user's own address (3/hour per user).
 * Anonymous callers are redirected to sign-in; the response never reveals delivery details.
 */
export async function resendVerificationAction(_prev: AccountState, formData: FormData): Promise<AccountState> {
  const locale = localeOf(formData);
  const user = await requireOrRedirect(locale);
  if (user.emailVerifiedAt) return { ok: true, message: "alreadyVerified" };
  const rl = await rateLimit(`verify:resend:${user.id}`, 3, 60 * 60_000, { failClosed: true });
  if (!rl.allowed) return { message: "tooMany" };
  try {
    await sendVerificationEmail({ id: user.id, email: user.email, name: user.name }, locale);
    await audit({ actorId: user.id, actorEmail: user.email, action: "email.verify_resend", target: user.id });
  } catch (e) {
    console.error("[verify-resend] failed", e instanceof Error ? e.message : e);
    return { message: "genericError" };
  }
  return { ok: true, message: "verificationSent" };
}

export async function requestDeletionAction(_prev: AccountState, formData: FormData): Promise<AccountState> {
  const locale = localeOf(formData);
  const user = await requireOrRedirect(locale);
  if (formData.get("confirm") !== "yes") return { message: "genericError" };
  try {
    await db.update(users).set({ deletionRequestedAt: new Date(), updatedAt: new Date() }).where(eq(users.id, user.id));
    await audit({ actorId: user.id, actorEmail: user.email, action: "account.delete_request", target: user.id });
  } catch (e) {
    console.error("[deletion] failed", e instanceof Error ? e.message : e);
    return { message: "genericError" };
  }
  revalidatePath(`/${locale}/account`, "page");
  return { ok: true, message: "deleteRequested" };
}
