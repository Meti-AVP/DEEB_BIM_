"use client";
import { useActionState, useState } from "react";
import { useDict } from "@/components/site/LocaleProvider";
import { Icon } from "@/components/site/Icons";
import { linkPurchaseToUser } from "@/lib/actions/admin/purchases";
import type { ActionState } from "@/lib/actions/admin/shared";
import { ActionToast } from "./Toast";
import { Field } from "./Field";

export function LinkUserForm({ purchaseId, currentEmail }: { purchaseId: string; currentEmail?: string | null }) {
  const dict = useDict();
  const [state, action, pending] = useActionState(linkPurchaseToUser, { ok: false } as ActionState);
  const [email, setEmail] = useState(currentEmail ?? "");
  const a = dict.admin;
  return (
    <form action={action} className="space-y-4">
      <input type="hidden" name="id" value={purchaseId} />
      <p className="text-[13.5px] text-fg-3">{a.purchasesUi.linkHint}</p>
      <Field id="link-email" label={a.purchasesUi.linkEmail} error={state.errors?.email}>
        <input id="link-email" name="email" type="email" className="input" value={email} onChange={(e) => setEmail(e.target.value)} dir="ltr" required autoComplete="off" />
      </Field>
      <button type="submit" className="btn btn-primary btn-sm" disabled={pending || !email.trim()} aria-busy={pending}>
        <Icon name="link" size={15} />
        {pending ? dict.admin.ui.working : a.purchases.link}
      </button>
      <ActionToast state={state} inline />
    </form>
  );
}
