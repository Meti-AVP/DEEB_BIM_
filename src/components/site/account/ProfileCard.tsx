"use client";
import { useActionState, useState } from "react";
import { updateProfileAction, type AccountState } from "@/lib/actions/account";
import { useLocale } from "@/components/site/LocaleProvider";
import { Icon } from "@/components/site/Icons";
import { FormAlert, SubmitButton, TextField, useCodeText } from "@/components/site/auth/fields";
import { VerifyNotice } from "@/components/site/account/VerifyNotice";
import { cn } from "@/lib/utils";

export type ProfileData = {
  name: string;
  email: string;
  company: string | null;
  discipline: string | null;
  memberSince: string;
  lastSignIn: string | null;
  emailVerified: boolean;
  authProvider?: "password" | "google";
};

const initial: AccountState = {};

export function ProfileCard({ profile }: { profile: ProfileData }) {
  const { locale, dict } = useLocale();
  const text = useCodeText();
  const [state, action] = useActionState(updateProfileAction, initial);
  const [editing, setEditing] = useState(false);
  // close the editor when a save round-trips successfully (adjust-on-prop-change pattern)
  const [seen, setSeen] = useState(state);
  if (state !== seen) {
    setSeen(state);
    if (state.ok) setEditing(false);
  }
  const f = state.fields ?? {};

  return (
    <section className="card p-6 sm:p-7" aria-labelledby="profile-title">
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="eyebrow">{dict.account.profile}</p>
          <h2 id="profile-title" className="mt-2 font-display text-2xl font-bold">
            {profile.name}
          </h2>
          <p className="mt-1 text-sm text-fg-2" dir="ltr">
            {profile.email}
          </p>
        </div>
        {!editing ? (
          <button type="button" className="btn btn-secondary btn-sm shrink-0" onClick={() => setEditing(true)}>
            <Icon name="wrench" size={15} />
            {dict.common.edit}
          </button>
        ) : null}
      </div>

      <div className="mt-4 flex flex-wrap gap-2">
        <span className={cn("badge", profile.emailVerified ? "badge-success" : "badge-muted")}>
          <span className="dot" aria-hidden="true" />
          {profile.emailVerified ? dict.account.emailVerified : dict.account.emailUnverified}
        </span>
        {profile.authProvider === "google" ? <span className="badge badge-cyan">{dict.oauth.signedInWithGoogle}</span> : null}
      </div>

      {!profile.emailVerified ? (
        <div className="mt-5">
          <VerifyNotice email={profile.email} />
        </div>
      ) : null}

      {state.ok && state.message && !editing ? (
        <div className="mt-5">
          <FormAlert tone="success">{text(state.message)}</FormAlert>
        </div>
      ) : null}

      {editing ? (
        <form action={action} className="mt-6 space-y-5" noValidate>
          <input type="hidden" name="locale" value={locale} />
          {state.message && !state.ok ? <FormAlert tone="error">{text(state.message)}</FormAlert> : null}
          <TextField label={dict.auth.name} name="name" defaultValue={profile.name} autoComplete="name" required minLength={2} error={text(f.name)} />
          <div className="grid gap-5 sm:grid-cols-2">
            <TextField label={dict.account.company} name="company" defaultValue={profile.company ?? ""} autoComplete="organization" optional error={text(f.company)} />
            <TextField label={dict.account.discipline} name="discipline" defaultValue={profile.discipline ?? ""} placeholder={dict.auth.disciplinePlaceholder} optional error={text(f.discipline)} />
          </div>
          <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
            <button type="button" className="btn btn-ghost" onClick={() => setEditing(false)}>
              {dict.common.cancel}
            </button>
            <SubmitButton pendingLabel={dict.common.saving} className="sm:w-auto">
              {dict.account.updateProfile}
            </SubmitButton>
          </div>
        </form>
      ) : (
        <dl className="mt-6 grid gap-x-6 gap-y-4 text-sm sm:grid-cols-2">
          <Row label={dict.account.company} value={profile.company || dict.common.notSet} muted={!profile.company} />
          <Row label={dict.account.discipline} value={profile.discipline || dict.common.notSet} muted={!profile.discipline} />
          <Row label={dict.account.memberSince} value={profile.memberSince} />
          <Row label={dict.account.lastSignIn} value={profile.lastSignIn || "—"} />
        </dl>
      )}
    </section>
  );
}

function Row({ label, value, muted }: { label: string; value: string; muted?: boolean }) {
  return (
    <div className="border-t border-[var(--line-1)] pt-3">
      <dt className="text-[11.5px] font-semibold uppercase tracking-[0.06em] text-fg-3 rtl:tracking-normal rtl:normal-case rtl:text-[12.5px]">{label}</dt>
      <dd className={cn("mt-1 tnum", muted ? "text-fg-3" : "text-fg")}>{value}</dd>
    </div>
  );
}
