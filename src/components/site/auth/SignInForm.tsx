"use client";
import Link from "next/link";
import { useActionState } from "react";
import { loginAction, type AuthState } from "@/lib/actions/auth";
import { useLocale } from "@/components/site/LocaleProvider";
import { withLocale } from "@/i18n/config";
import { FormAlert, PasswordField, SubmitButton, TextField, useCodeText } from "./fields";
import { GoogleButton } from "./GoogleButton";

const initial: AuthState = {};

export function SignInForm({
  returnTo,
  resetDone,
  googleEnabled,
  oauthError,
}: {
  returnTo?: string;
  resetDone?: boolean;
  googleEnabled?: boolean;
  oauthError?: "failed" | "unavailable";
}) {
  const { locale, dict } = useLocale();
  const text = useCodeText();
  const [state, action] = useActionState(loginAction, initial);
  const f = state.fields ?? {};

  return (
    <form action={action} className="space-y-5" noValidate>
      <input type="hidden" name="locale" value={locale} />
      {returnTo ? <input type="hidden" name="returnTo" value={returnTo} /> : null}

      {oauthError && !state.message ? <FormAlert tone="error">{oauthError === "failed" ? dict.oauth.failed : dict.oauth.unavailable}</FormAlert> : null}
      {resetDone && !state.message ? <FormAlert tone="success">{dict.auth.resetDone}</FormAlert> : null}
      {state.message ? <FormAlert tone="error">{text(state.message)}</FormAlert> : null}
      {googleEnabled ? <GoogleButton returnTo={returnTo} /> : null}

      <TextField label={dict.auth.email} name="email" type="email" autoComplete="email" inputMode="email" dir="ltr" required error={text(f.email)} />
      <div>
        <PasswordField label={dict.auth.password} name="password" autoComplete="current-password" required error={text(f.password)} />
        <div className="mt-2 text-end">
          <Link href={withLocale(locale, "/forgot")} className="text-[13px] text-fg-3 underline-offset-4 transition hover:text-brand-300 hover:underline">
            {dict.auth.forgot}
          </Link>
        </div>
      </div>

      <SubmitButton pendingLabel={dict.auth.working}>{dict.auth.submitSignIn}</SubmitButton>
    </form>
  );
}
