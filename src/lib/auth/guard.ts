import "server-only";
import { notFound, redirect } from "next/navigation";
import { withLocale, type Locale } from "@/i18n/config";
import { getCurrentUser, type SafeUser } from "./session";

/**
 * Page-level admin guard. Layouts are not re-run on client navigations and a page segment can be
 * fetched independently of its layout, so every `admin/**\/page.tsx` must call this itself.
 * Unauthenticated → sign-in with returnTo; authenticated non-admin → 404 (no admin surface leaks).
 */
export async function requireAdminPage(locale: Locale, returnTo = "/admin"): Promise<SafeUser> {
  const user = await getCurrentUser();
  if (!user) redirect(withLocale(locale, `/signin?returnTo=${encodeURIComponent(withLocale(locale, returnTo))}`));
  if (user.role !== "admin") notFound();
  return user;
}
