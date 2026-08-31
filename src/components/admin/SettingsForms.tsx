"use client";
import { useActionState, useState } from "react";
import { useDict } from "@/components/site/LocaleProvider";
import { Icon } from "@/components/site/Icons";
import { changeAdminPassword, setAdminRole, updateAdminProfile } from "@/lib/actions/admin/settings";
import type { ActionState } from "@/lib/actions/admin/shared";
import { ActionToast } from "./Toast";
import { Field } from "./Field";
import { ConfirmButton } from "./ConfirmButton";

export function ProfileForm({ user }: { user: { name: string; email: string; company: string | null; discipline: string | null } }) {
  const dict = useDict();
  const [state, action, pending] = useActionState(updateAdminProfile, { ok: false } as ActionState);
  const [v, setV] = useState({ name: user.name, company: user.company ?? "", discipline: user.discipline ?? "" });
  const su = dict.admin.settingsUi;
  return (
    <form action={action} className="space-y-4">
      <Field id="p-name" label={su.name} error={state.errors?.name} required>
        <input id="p-name" name="name" className="input" value={v.name} onChange={(e) => setV((c) => ({ ...c, name: e.target.value }))} required maxLength={120} />
      </Field>
      <Field id="p-email" label={su.email} help={su.emailHint}>
        <input id="p-email" className="input opacity-70" value={user.email} readOnly dir="ltr" />
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field id="p-company" label={dict.auth.company} error={state.errors?.company}>
          <input id="p-company" name="company" className="input" value={v.company} onChange={(e) => setV((c) => ({ ...c, company: e.target.value }))} maxLength={160} />
        </Field>
        <Field id="p-discipline" label={dict.auth.discipline} error={state.errors?.discipline}>
          <input id="p-discipline" name="discipline" className="input" value={v.discipline} onChange={(e) => setV((c) => ({ ...c, discipline: e.target.value }))} maxLength={160} />
        </Field>
      </div>
      <button type="submit" className="btn btn-primary btn-sm" disabled={pending} aria-busy={pending}>
        {pending ? dict.common.saving : dict.common.save}
      </button>
      <ActionToast state={state} inline />
    </form>
  );
}

export function PasswordForm() {
  const dict = useDict();
  const [state, action, pending] = useActionState(changeAdminPassword, { ok: false } as ActionState);
  const [v, setV] = useState({ current: "", next: "", confirm: "" });
  const su = dict.admin.settingsUi;
  const mismatch = v.next && v.confirm && v.next !== v.confirm;
  return (
    <form
      action={(fd) => {
        action(fd);
        setV({ current: "", next: "", confirm: "" });
      }}
      className="space-y-4"
    >
      <Field id="pw-current" label={dict.admin.settings.currentPassword} error={state.errors?.current} required>
        <input id="pw-current" name="current" type="password" className="input" value={v.current} onChange={(e) => setV((c) => ({ ...c, current: e.target.value }))} autoComplete="current-password" required />
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field id="pw-next" label={su.newPassword} error={state.errors?.next} help={dict.auth.passwordHint} required>
          <input id="pw-next" name="next" type="password" className="input" value={v.next} onChange={(e) => setV((c) => ({ ...c, next: e.target.value }))} autoComplete="new-password" minLength={8} required />
        </Field>
        <Field id="pw-confirm" label={su.confirmPassword} error={state.errors?.confirm ?? (mismatch ? "mismatch" : undefined)} required>
          <input id="pw-confirm" name="confirm" type="password" className="input" value={v.confirm} onChange={(e) => setV((c) => ({ ...c, confirm: e.target.value }))} autoComplete="new-password" required />
        </Field>
      </div>
      <button type="submit" className="btn btn-secondary btn-sm" disabled={pending || !!mismatch || !v.current || v.next.length < 8} aria-busy={pending}>
        <Icon name="shield" size={15} />
        {pending ? dict.admin.ui.working : dict.auth.updatePassword}
      </button>
      <ActionToast state={state} inline />
    </form>
  );
}

export function PromoteForm() {
  const dict = useDict();
  const [state, action, pending] = useActionState(setAdminRole, { ok: false } as ActionState);
  const [email, setEmail] = useState("");
  const su = dict.admin.settingsUi;
  return (
    <form action={action} className="space-y-3">
      <input type="hidden" name="mode" value="promote" />
      <p className="text-[13.5px] text-fg-3">{su.promoteHint}</p>
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
        <Field id="promote-email" label={su.promoteEmail} error={state.errors?.email} className="flex-1">
          <input id="promote-email" name="email" type="email" className="input" value={email} onChange={(e) => setEmail(e.target.value)} dir="ltr" required autoComplete="off" />
        </Field>
        <button type="submit" className="btn btn-secondary shrink-0" disabled={pending || !email.trim()} aria-busy={pending}>
          <Icon name="plus" size={15} />
          {su.promote}
        </button>
      </div>
      <ActionToast state={state} inline />
    </form>
  );
}

export function DemoteButton({ email, disabled }: { email: string; disabled?: boolean }) {
  const dict = useDict();
  const [state, action, pending] = useActionState(setAdminRole, { ok: false } as ActionState);
  return (
    <form action={action} className="inline-flex">
      <input type="hidden" name="mode" value="demote" />
      <input type="hidden" name="email" value={email} />
      <ConfirmButton className="btn btn-ghost btn-sm text-danger" disabled={pending || disabled} title={disabled ? dict.admin.settingsUi.cannotDemoteSelf : undefined}>
        <Icon name="trash" size={14} />
        {dict.admin.settingsUi.demote}
      </ConfirmButton>
      <ActionToast state={state} />
    </form>
  );
}
