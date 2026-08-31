"use client";
import { useActionState, useId, useState } from "react";
import { contactAction, type ContactState } from "@/lib/actions/contact";
import { tpl, useDict } from "@/components/site/LocaleProvider";
import { Icon } from "@/components/site/Icons";
import { FormAlert, SubmitButton, TextField, useCodeText } from "@/components/site/auth/fields";

type Prefill = { name?: string; email?: string; addinSlug?: string; addinName?: string };

const initial: ContactState = {};

/** Outer shell owns a "round" so the inner form can be remounted (reset) after success. */
export function ContactForm({ prefill }: { prefill: Prefill }) {
  const [round, setRound] = useState(0);
  return <ContactFormInner key={round} prefill={prefill} onReset={() => setRound((r) => r + 1)} />;
}

function ContactFormInner({ prefill, onReset }: { prefill: Prefill; onReset: () => void }) {
  const dict = useDict();
  const text = useCodeText();
  const [state, action] = useActionState(contactAction, initial);
  const msgId = useId();
  const f = state.fields ?? {};

  if (state.ok) {
    return (
      <div className="flex flex-col items-center py-8 text-center" role="status">
        <span className="grid h-14 w-14 place-items-center rounded-2xl bg-success/12 text-success">
          <Icon name="check" size={26} />
        </span>
        <h2 className="mt-5 font-display text-2xl font-bold">{dict.contact.sentTitle}</h2>
        <p className="mt-2 max-w-sm text-[14.5px] text-fg-2">{dict.contact.sent}</p>
        <button type="button" className="btn btn-secondary btn-sm mt-6" onClick={onReset}>
          {dict.contact.sendAnother}
        </button>
      </div>
    );
  }

  return (
    <form action={action} className="space-y-5" noValidate>
      {prefill.addinSlug ? <input type="hidden" name="addinSlug" value={prefill.addinSlug} /> : null}
      {/* honeypot — hidden from humans, tempting for bots */}
      <div className="absolute -start-[9999px] h-px w-px overflow-hidden opacity-0" aria-hidden="true">
        <label>
          website
          <input type="text" name="website" tabIndex={-1} autoComplete="off" />
        </label>
      </div>

      {state.message && !state.ok ? <FormAlert tone="error">{text(state.message)}</FormAlert> : null}
      {prefill.addinName ? (
        <FormAlert tone="info">
          <strong className="font-semibold">{tpl(dict.contact.aboutAddin, { name: prefill.addinName })}</strong>
          <span className="block text-[12.5px] opacity-80">{dict.contact.aboutAddinHint}</span>
        </FormAlert>
      ) : null}

      <div className="grid gap-5 sm:grid-cols-2">
        <TextField label={dict.contact.name} name="name" autoComplete="name" required minLength={2} defaultValue={prefill.name ?? ""} error={text(f.name)} />
        <TextField label={dict.contact.email} name="email" type="email" inputMode="email" autoComplete="email" dir="ltr" required defaultValue={prefill.email ?? ""} error={text(f.email)} />
      </div>
      <TextField label={dict.contact.subject} name="subject" placeholder={dict.contact.subjectPlaceholder} optional maxLength={200} error={text(f.subject)} />
      <div>
        <label htmlFor={msgId} className="label">
          {dict.contact.message}
        </label>
        <textarea
          id={msgId}
          name="message"
          className="textarea min-h-[160px]"
          placeholder={dict.contact.messagePlaceholder}
          required
          minLength={10}
          maxLength={4000}
          aria-invalid={f.message ? "true" : undefined}
          aria-describedby={f.message ? `${msgId}-err` : undefined}
        />
        {f.message ? (
          <p id={`${msgId}-err`} className="field-error" role="alert">
            {text(f.message)}
          </p>
        ) : null}
      </div>
      <SubmitButton pendingLabel={dict.contact.sending} className="sm:w-auto sm:min-w-[200px]">
        <Icon name="arrow" size={16} className="rtl:-scale-x-100" />
        {dict.contact.send}
      </SubmitButton>
    </form>
  );
}
