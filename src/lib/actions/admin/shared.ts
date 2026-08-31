import "server-only";
import { AuthError, requireAdmin, type SafeUser } from "@/lib/auth/session";
import { assertSameOrigin } from "@/lib/security";
import { isLocale, type Locale } from "@/i18n/config";

/**
 * Generic state returned by admin Server Actions and consumed with useActionState.
 * `code` is a dictionary-independent message code; the client maps it to a localized string.
 */
export type ActionState<TData = undefined> = {
  ok: boolean;
  code?: string;
  errors?: Record<string, string>;
  data?: TData;
  /** monotonically increasing so identical results still re-trigger toasts */
  stamp?: number;
};

export const idle: ActionState = { ok: false };

export async function guard(): Promise<SafeUser> {
  if (!(await assertSameOrigin())) throw new AuthError("forbidden");
  return requireAdmin();
}

export function fail(code: string, errors?: Record<string, string>): ActionState<never> {
  return { ok: false, code, errors, stamp: Date.now() };
}
export function succeed<T = undefined>(code: string, data?: T): ActionState<T> {
  return { ok: true, code, data, stamp: Date.now() };
}

export function isAuthError(e: unknown): e is AuthError {
  return e instanceof AuthError;
}

export function localeFrom(formData: FormData): Locale {
  const raw = String(formData.get("locale") || "en");
  return isLocale(raw) ? raw : "en";
}

export const str = (fd: FormData, k: string) => {
  const v = fd.get(k);
  return typeof v === "string" ? v : "";
};
export const bool = (fd: FormData, k: string) => {
  const v = fd.get(k);
  return v === "on" || v === "true" || v === "1";
};
