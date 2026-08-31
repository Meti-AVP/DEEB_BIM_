"use client";
import { useActionState } from "react";
import { forgotAction, type AuthState } from "@/lib/actions/auth";
import { useLocale } from "@/components/site/LocaleProvider";
import { FormAlert, SubmitButton, TextField, useCodeText } from "./fields";

const initial: AuthState = {};

export function ForgotForm() {
  const { locale, dict } = useLocale();
  const text = useCodeText();
  const [state, action] = useActionState(forgotAction, initial);
  const f = state.fields ?? {};

  if (state.ok) {
    return <FormAlert tone="success">{dict.auth.forgotSent}</FormAlert>;
  }

  return (
    <form action={action} className="space-y-5" noValidate>
      <input type="hidden" name="locale" value={locale} />
      {state.message ? <FormAlert tone="error">{text(state.message)}</FormAlert> : null}
      <TextField label={dict.auth.email} name="email" type="email" autoComplete="email" inputMode="email" dir="ltr" required error={text(f.email)} />
      <SubmitButton pendingLabel={dict.auth.working}>{dict.auth.sendLink}</SubmitButton>
    </form>
  );
}
