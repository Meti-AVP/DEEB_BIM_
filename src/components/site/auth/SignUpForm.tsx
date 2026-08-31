"use client";
import Link from "next/link";
import { useActionState } from "react";
import { registerAction, type AuthState } from "@/lib/actions/auth";
import { useLocale } from "@/components/site/LocaleProvider";
import { withLocale } from "@/i18n/config";
import { FormAlert, PasswordField, SubmitButton, TextField, useCodeText } from "./fields";
import { GoogleButton } from "./GoogleButton";

const initial: AuthState = {};

export function SignUpForm({
  returnTo,
  googleEnabled,
  oauthError,
}: {
  returnTo?: string;
  googleEnabled?: boolean;
  oauthError?: "failed" | "unavailable";
}) {
  const { locale, dict } = useLocale();
  const text = useCodeText();
  const [state, action] = useActionState(registerAction, initial);
  const f = state.fields ?? {};

  return (
    <form action={action} className="space-y-5" noValidate>
      <input type="hidden" name="locale" value={locale} />
      {returnTo ? <input type="hidden" name="returnTo" value={returnTo} /> : null}

      {oauthError && !state.message ? <FormAlert tone="error">{oauthError === "failed" ? dict.oauth.failed : dict.oauth.unavailable}</FormAlert> : null}
      {state.message ? <FormAlert tone="error">{text(state.message)}</FormAlert> : null}
      {googleEnabled ? <GoogleButton returnTo={returnTo} /> : null}

      <TextField label={dict.auth.name} name="name" autoComplete="name" required minLength={2} error={text(f.name)} />
      <TextField label={dict.auth.email} name="email" type="email" autoComplete="email" inputMode="email" dir="ltr" required error={text(f.email)} />
      <PasswordField label={dict.auth.password} name="password" autoComplete="new-password" required minLength={8} hint={dict.auth.passwordHint} error={text(f.password)} />

      <div className="grid gap-5 sm:grid-cols-2">
        <TextField label={dict.auth.company} name="company" autoComplete="organization" optional />
        <TextField label={dict.auth.discipline} name="discipline" placeholder={dict.auth.disciplinePlaceholder} optional />
      </div>

      <div>
        <label className="flex cursor-pointer items-start gap-3 text-[13.5px] leading-relaxed text-fg-2">
          <input type="checkbox" name="accept" className="checkbox mt-1 shrink-0" required aria-invalid={f.accept ? "true" : undefined} />
          <span>
            {dict.auth.acceptPrefix}{" "}
            <Link href={withLocale(locale, "/privacy")} className="text-brand-300 underline underline-offset-4">
              {dict.auth.privacyLink}
            </Link>{" "}
            {dict.auth.and}{" "}
            <Link href={withLocale(locale, "/terms")} className="text-brand-300 underline underline-offset-4">
              {dict.auth.termsLink}
            </Link>
          </span>
        </label>
        {f.accept ? (
          <p className="field-error" role="alert">
            {text(f.accept)}
          </p>
        ) : null}
      </div>

      <SubmitButton pendingLabel={dict.auth.working}>{dict.auth.submitSignUp}</SubmitButton>
    </form>
  );
}
