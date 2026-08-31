"use client";
import { useActionState, type ReactNode } from "react";
import type { ActionState } from "@/lib/actions/admin/shared";
import { ActionToast } from "./Toast";
import { ConfirmButton } from "./ConfirmButton";
import { cn } from "@/lib/utils";


/**
 * One-button Server Action form (publish, feature, archive, delete…). Hidden fields carry the payload.
 * `confirm` turns the button into a two-step ConfirmButton.
 */
export function ActionForm<T>({ action, fields, children, className, buttonClassName = "btn btn-secondary btn-sm", confirm, confirmLabel, title, disabled }: {
  action: (prev: ActionState<T>, fd: FormData) => Promise<ActionState<T>>;
  fields: Record<string, string | number | boolean>;
  children: ReactNode;
  className?: string;
  buttonClassName?: string;
  confirm?: boolean;
  confirmLabel?: string;
  title?: string;
  disabled?: boolean;
}) {
  const [state, formAction, pending] = useActionState(action, { ok: false } as ActionState<T>);
  return (
    <form action={formAction} className={cn("inline-flex", className)}>
      {Object.entries(fields).map(([k, v]) => (
        <input key={k} type="hidden" name={k} value={String(v)} />
      ))}
      {confirm ? (
        <ConfirmButton className={buttonClassName} confirmLabel={confirmLabel} disabled={pending || disabled} title={title}>
          {children}
        </ConfirmButton>
      ) : (
        <button type="submit" className={buttonClassName} disabled={pending || disabled} title={title} aria-busy={pending}>
          {children}
        </button>
      )}
      <ActionToast state={state} />
    </form>
  );
}
