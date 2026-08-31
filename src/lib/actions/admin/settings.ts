"use server";
import { revalidatePath } from "next/cache";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { users } from "@/db/schema";
import { audit } from "@/lib/audit";
import { hashPassword, verifyPassword } from "@/lib/auth/password";
import { createSession, revokeAllSessions } from "@/lib/auth/session";
import { changePasswordSchema, emailSchema, fieldErrors, profileSchema } from "@/lib/validation";
import { normalizeEmail } from "@/lib/utils";
import { fail, guard, isAuthError, str, succeed, type ActionState } from "./shared";

export async function updateAdminProfile(_prev: ActionState, fd: FormData): Promise<ActionState> {
  let admin;
  try {
    admin = await guard();
  } catch (e) {
    return fail(isAuthError(e) ? "forbidden" : "error");
  }
  const parsed = profileSchema.safeParse({ name: str(fd, "name"), company: str(fd, "company"), discipline: str(fd, "discipline") });
  if (!parsed.success) return fail("validation", fieldErrors(parsed.error));
  await db
    .update(users)
    .set({ name: parsed.data.name, company: parsed.data.company || null, discipline: parsed.data.discipline || null, updatedAt: new Date() })
    .where(eq(users.id, admin.id));
  await audit({ actorId: admin.id, actorEmail: admin.email, action: "admin.profile", target: admin.id });
  revalidatePath("/[locale]/admin", "layout");
  return succeed("profileSaved");
}

export async function changeAdminPassword(_prev: ActionState, fd: FormData): Promise<ActionState> {
  let admin;
  try {
    admin = await guard();
  } catch (e) {
    return fail(isAuthError(e) ? "forbidden" : "error");
  }
  const parsed = changePasswordSchema.safeParse({ current: str(fd, "current"), next: str(fd, "next") });
  if (!parsed.success) return fail("validation", fieldErrors(parsed.error));
  if (parsed.data.next !== str(fd, "confirm")) return fail("passwordMismatch", { confirm: "mismatch" });
  const row = (await db.select({ hash: users.passwordHash }).from(users).where(eq(users.id, admin.id)).limit(1))[0];
  if (!row || !(await verifyPassword(parsed.data.current, row.hash))) {
    await audit({ actorId: admin.id, actorEmail: admin.email, action: "admin.password", target: admin.id, outcome: "wrong_password" });
    return fail("wrongPassword", { current: "wrong" });
  }
  await db.update(users).set({ passwordHash: await hashPassword(parsed.data.next), updatedAt: new Date() }).where(eq(users.id, admin.id));
  // sign out every session (including this one), then mint a fresh session for the current browser
  await revokeAllSessions(admin.id);
  await createSession(admin.id);
  await audit({ actorId: admin.id, actorEmail: admin.email, action: "admin.password", target: admin.id });
  return succeed("passwordChanged");
}

export async function setAdminRole(_prev: ActionState, fd: FormData): Promise<ActionState> {
  let admin;
  try {
    admin = await guard();
  } catch (e) {
    return fail(isAuthError(e) ? "forbidden" : "error");
  }
  const promote = str(fd, "mode") === "promote";
  const email = emailSchema.safeParse(str(fd, "email"));
  if (!email.success) return fail("validation", { email: "invalid" });
  const target = (await db.select({ id: users.id, role: users.role }).from(users).where(eq(users.emailNormalized, normalizeEmail(email.data))).limit(1))[0];
  if (!target) return fail("userNotFound", { email: "notFound" });
  if (!promote && target.id === admin.id) return fail("cannotDemoteSelf");
  await db.update(users).set({ role: promote ? "admin" : "customer", updatedAt: new Date() }).where(eq(users.id, target.id));
  if (!promote) await revokeAllSessions(target.id);
  await audit({ actorId: admin.id, actorEmail: admin.email, action: promote ? "admin.promote" : "admin.demote", target: target.id, meta: { email: email.data } });
  revalidatePath("/[locale]/admin/settings", "page");
  return succeed(promote ? "adminAdded" : "adminRemoved");
}
