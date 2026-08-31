"use client";
import { useActionState, useState } from "react";
import { requestDeletionAction, type AccountState } from "@/lib/actions/account";
import { useLocale } from "@/components/site/LocaleProvider";
import { Icon } from "@/components/site/Icons";
import { FormAlert, SubmitButton, useCodeText } from "@/components/site/auth/fields";

const initial: AccountState = {};

export function DeleteAccount({ requestedLabel }: { requestedLabel: string | null }) {
  const { locale, dict } = useLocale();
  const text = useCodeText();
  const [state, action] = useActionState(requestDeletionAction, initial);
  const [confirming, setConfirming] = useState(false);

  if (requestedLabel || state.ok) {
    return <FormAlert tone="info">{state.ok ? dict.account.deleteRequested : requestedLabel}</FormAlert>;
  }

  return (
    <div className="space-y-4">
      <p className="text-[13.5px] leading-relaxed text-fg-2">{dict.account.deleteHint}</p>
      {state.message && !state.ok ? <FormAlert tone="error">{text(state.message)}</FormAlert> : null}
      {!confirming ? (
        <button type="button" className="btn btn-secondary btn-sm text-danger" onClick={() => setConfirming(true)}>
          <Icon name="trash" size={15} />
          {dict.account.deleteRequest}
        </button>
      ) : (
        <form action={action} className="rounded-xl border border-danger/30 bg-danger/5 p-4" role="alertdialog" aria-labelledby="del-title" aria-describedby="del-body">
          <input type="hidden" name="locale" value={locale} />
          <input type="hidden" name="confirm" value="yes" />
          <h3 id="del-title" className="font-semibold text-fg">
            {dict.account.deleteConfirmTitle}
          </h3>
          <p id="del-body" className="mt-1 text-[13.5px] leading-relaxed text-fg-2">
            {dict.account.deleteConfirmBody}
          </p>
          <div className="mt-4 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => setConfirming(false)} autoFocus>
              {dict.common.cancel}
            </button>
            <SubmitButton pendingLabel={dict.auth.working} variant="btn-danger" className="btn-sm sm:w-auto">
              {dict.common.confirm}
            </SubmitButton>
          </div>
        </form>
      )}
    </div>
  );
}
