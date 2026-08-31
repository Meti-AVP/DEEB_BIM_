"use client";
import Link from "next/link";
import { useActionState } from "react";
import { resetAction, type AuthState } from "@/lib/actions/auth";
import { useLocale } from "@/components/site/LocaleProvider";
import { withLocale } from "@/i18n/config";
import { FormAlert, PasswordField, SubmitButton, useCodeText } from "./fields";

const initial: AuthState = {};

export function ResetForm({ token }: { token: string }) {
  const { locale, dict } = useLocale();
  const text = useCodeText();
  const [state, action] = useActionState(resetAction, initial);
  const f = state.fields ?? {};

  if (!token) {
    return (
      <div className="space-y-5">
        <FormAlert tone="info">{dict.auth.resetMissing}</FormAlert>
        <Link href={withLocale(locale, "/forgot")} className="btn btn-secondary w-full">
          {dict.auth.sendLink}
        </Link>
      </div>
    );
  }

  return (
    <form action={action} className="space-y-5" noValidate>
      <input type="hidden" name="locale" value={locale} />
      <input type="hidden" name="token" value={token} />
      {state.message ? (
        <div className="space-y-3">
          <FormAlert tone="error">{text(state.message)}</FormAlert>
          {state.message === "resetInvalid" ? (
            <Link href={withLocale(locale, "/forgot")} className="btn btn-secondary btn-sm w-full">
              {dict.auth.sendLink}
            </Link>
          ) : null}
        </div>
      ) : null}
      <PasswordField label={dict.auth.newPassword} name="password" autoComplete="new-password" required minLength={8} hint={dict.auth.passwordHint} error={text(f.password)} />
      <SubmitButton pendingLabel={dict.auth.working}>{dict.auth.updatePassword}</SubmitButton>
    </form>
  );
}
