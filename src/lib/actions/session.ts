"use server";
import { redirect } from "next/navigation";
import { destroySession, getCurrentUser } from "@/lib/auth/session";
import { recordEvent } from "@/lib/audit";
import { isLocale, withLocale } from "@/i18n/config";

/** Sign out (Server Action). Usage: <form action={signOutAction}><input type="hidden" name="locale" value={locale}/>… */
export async function signOutAction(formData: FormData): Promise<void> {
  const raw = String(formData.get("locale") || "en");
  const locale = isLocale(raw) ? raw : "en";
  const user = await getCurrentUser();
  await destroySession();
  if (user) await recordEvent({ type: "signout", userId: user.id });
  redirect(withLocale(locale, "/?signedout=1"));
}
