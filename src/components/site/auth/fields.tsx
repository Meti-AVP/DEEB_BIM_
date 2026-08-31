"use client";
import { useId, useState, type InputHTMLAttributes, type ReactNode } from "react";
import { useFormStatus } from "react-dom";
import { useDict } from "@/components/site/LocaleProvider";
import { Icon } from "@/components/site/Icons";
import { cn } from "@/lib/utils";

type FieldProps = {
  label: string;
  name: string;
  error?: string;
  hint?: string;
  optional?: boolean;
} & Omit<InputHTMLAttributes<HTMLInputElement>, "name">;

export function TextField({ label, name, error, hint, optional, className, ...rest }: FieldProps) {
  const dict = useDict();
  const id = useId();
  const errId = `${id}-err`;
  const hintId = `${id}-hint`;
  return (
    <div className={className}>
      <label htmlFor={id} className="label flex items-baseline justify-between gap-3">
        <span>{label}</span>
        {optional ? <span className="text-[11.5px] font-normal text-fg-3">{dict.common.optional}</span> : null}
      </label>
      <input
        id={id}
        name={name}
        className="input"
        aria-invalid={error ? "true" : undefined}
        aria-describedby={error ? errId : hint ? hintId : undefined}
        {...rest}
      />
      {error ? (
        <p id={errId} className="field-error" role="alert">
          {error}
        </p>
      ) : hint ? (
        <p id={hintId} className="help">
          {hint}
        </p>
      ) : null}
    </div>
  );
}

export function PasswordField({ label, name, error, hint, className, ...rest }: FieldProps) {
  const dict = useDict();
  const id = useId();
  const [show, setShow] = useState(false);
  const errId = `${id}-err`;
  const hintId = `${id}-hint`;
  return (
    <div className={className}>
      <label htmlFor={id} className="label">
        {label}
      </label>
      <div className="relative">
        <input
          id={id}
          name={name}
          type={show ? "text" : "password"}
          className="input pe-12"
          dir="ltr"
          aria-invalid={error ? "true" : undefined}
          aria-describedby={error ? errId : hint ? hintId : undefined}
          {...rest}
        />
        <button
          type="button"
          onClick={() => setShow((v) => !v)}
          aria-label={show ? dict.auth.hidePassword : dict.auth.showPassword}
          aria-pressed={show}
          className="absolute end-1.5 top-1/2 grid h-9 w-9 -translate-y-1/2 place-items-center rounded-lg text-fg-3 transition hover:bg-brand-500/10 hover:text-brand-300"
        >
          <Icon name="eye" size={18} className={cn(show && "opacity-50")} />
        </button>
      </div>
      {error ? (
        <p id={errId} className="field-error" role="alert">
          {error}
        </p>
      ) : hint ? (
        <p id={hintId} className="help">
          {hint}
        </p>
      ) : null}
    </div>
  );
}

export function SubmitButton({ children, pendingLabel, className, variant = "btn-primary" }: { children: ReactNode; pendingLabel: string; className?: string; variant?: string }) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" className={cn("btn w-full", variant, className)} disabled={pending} aria-busy={pending}>
      {pending ? (
        <>
          <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/30 border-t-white" aria-hidden="true" />
          {pendingLabel}
        </>
      ) : (
        <>
          {variant === "btn-primary" ? <span className="sheen" aria-hidden="true" /> : null}
          {children}
        </>
      )}
    </button>
  );
}

export function FormAlert({ tone, children }: { tone: "error" | "success" | "info"; children: ReactNode }) {
  const styles = {
    error: "border-danger/30 bg-danger/10 text-danger",
    success: "border-success/30 bg-success/10 text-success",
    info: "border-brand-400/30 bg-brand-500/10 text-brand-200",
  }[tone];
  const icon = tone === "error" ? "warn" : tone === "success" ? "check" : "info";
  return (
    <div role={tone === "error" ? "alert" : "status"} className={cn("flex items-start gap-2.5 rounded-xl border px-3.5 py-3 text-[13.5px] leading-relaxed", styles)}>
      <Icon name={icon} size={16} className="mt-0.5 shrink-0" />
      <span>{children}</span>
    </div>
  );
}

/** Resolve an action error code to localized text (looks in auth, then account, then contact). */
export function useCodeText() {
  const dict = useDict();
  const tables = [dict.auth, dict.account, dict.contact] as unknown as Record<string, string>[];
  return (code?: string): string | undefined => {
    if (!code) return undefined;
    for (const t of tables) if (typeof t[code] === "string") return t[code];
    return dict.auth.genericError;
  };
}
