"use client";
import { useActionState, useState } from "react";
import { changePasswordAction, type AccountState } from "@/lib/actions/account";
import { useLocale } from "@/components/site/LocaleProvider";
import { FormAlert, PasswordField, SubmitButton, useCodeText } from "@/components/site/auth/fields";

const initial: AccountState = {};

export function PasswordForm() {
  const { locale, dict } = useLocale();
  const text = useCodeText();
  const [state, action] = useActionState(changePasswordAction, initial);
  // remount the form (clears inputs) after a successful change
  const [round, setRound] = useState(0);
  const [seen, setSeen] = useState(state);
  if (state !== seen) {
    setSeen(state);
    if (state.ok) setRound((r) => r + 1);
  }
  const f = state.fields ?? {};

  return (
    <form key={round} action={action} className="space-y-4" noValidate>
      <input type="hidden" name="locale" value={locale} />
      {state.message ? <FormAlert tone={state.ok ? "success" : "error"}>{text(state.message)}</FormAlert> : null}
      <PasswordField label={dict.account.currentPassword} name="current" autoComplete="current-password" required error={text(f.current)} />
      <PasswordField label={dict.account.newPassword} name="next" autoComplete="new-password" required minLength={8} hint={dict.auth.passwordHint} error={text(f.next)} />
      <SubmitButton pendingLabel={dict.common.saving} variant="btn-secondary">
        {dict.account.changePassword}
      </SubmitButton>
    </form>
  );
}
