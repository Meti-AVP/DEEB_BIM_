"use client";
import { useActionState } from "react";
import { resendVerificationAction, type AccountState } from "@/lib/actions/account";
import { tpl, useLocale } from "@/components/site/LocaleProvider";
import { Icon } from "@/components/site/Icons";
import { FormAlert, SubmitButton, useCodeText } from "@/components/site/auth/fields";

const initial: AccountState = {};

/**
 * Inline "confirm your email" notice with a resend control. Rendered only while the
 * signed-in user's address is unverified. Shared by the account page and /verify error state.
 */
export function VerifyNotice({ email, compact }: { email?: string; compact?: boolean }) {
  const { locale, dict } = useLocale();
  const text = useCodeText();
  const [state, action] = useActionState(resendVerificationAction, initial);

  if (state.ok && state.message) {
    return <FormAlert tone="success">{text(state.message)}</FormAlert>;
  }

  return (
    <form action={action} className="rounded-xl border border-brand-400/25 bg-brand-500/8 p-4" aria-labelledby="verify-notice-title">
      <input type="hidden" name="locale" value={locale} />
      <div className="flex items-start gap-3">
        <span className="mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-brand-500/15 text-brand-300" aria-hidden="true">
          <Icon name="mail" size={16} />
        </span>
        <div className="min-w-0 flex-1">
          <h3 id="verify-notice-title" className="text-[14.5px] font-semibold text-fg">
            {dict.account.verifyNoticeTitle}
          </h3>
          {!compact ? (
            <p className="mt-1 text-[13px] leading-relaxed text-fg-2">
              {tpl(dict.account.verifyNoticeBody, { email: email ?? "" })}
            </p>
          ) : null}
          {state.message && !state.ok ? (
            <div className="mt-3">
              <FormAlert tone="error">{text(state.message)}</FormAlert>
            </div>
          ) : null}
          <div className="mt-3">
            <SubmitButton pendingLabel={dict.auth.working} variant="btn-secondary" className="btn-sm w-auto">
              <Icon name="refresh" size={14} />
              {dict.account.resendVerification}
            </SubmitButton>
          </div>
        </div>
      </div>
    </form>
  );
}
