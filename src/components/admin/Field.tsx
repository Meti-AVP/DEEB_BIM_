"use client";
import { Children, cloneElement, isValidElement, type ReactElement, type ReactNode } from "react";
import { useDict } from "@/components/site/LocaleProvider";
import { fieldErrorFor } from "./messages";
import { cn } from "@/lib/utils";

type AriaProps = { "aria-describedby"?: string; "aria-invalid"?: boolean | "true" | "false" };

/**
 * Label + control + error/help wrapper for client forms.
 * The error/help text is wired to the control via `aria-describedby` / `aria-invalid` automatically
 * (the single child element gets the attributes; explicit props on the child still win).
 */
export function Field({ id, label, error, help, children, className, required, lang, dir }: { id: string; label: string; error?: string; help?: string; children: ReactNode; className?: string; required?: boolean; lang?: string; dir?: "ltr" | "rtl" | "auto" }) {
  const dict = useDict();
  const err = fieldErrorFor(dict, error);
  const errorId = `${id}-error`;
  const helpId = `${id}-help`;
  const describedBy = err ? errorId : help ? helpId : undefined;

  const kids = Children.toArray(children);
  const wired =
    kids.length === 1 && isValidElement<AriaProps>(kids[0])
      ? cloneElement(kids[0] as ReactElement<AriaProps>, {
          "aria-describedby": kids[0].props["aria-describedby"] ?? describedBy,
          "aria-invalid": kids[0].props["aria-invalid"] ?? (err ? true : undefined),
        })
      : children;

  return (
    <div className={cn("min-w-0", className)} lang={lang} dir={dir}>
      <label htmlFor={id} className="label flex items-center gap-2">
        {label}
        {required ? <span className="text-danger" aria-hidden="true">*</span> : null}
      </label>
      {wired}
      {err ? (
        <p className="field-error" id={errorId} role="alert">
          {err}
        </p>
      ) : help ? (
        <p className="help" id={helpId}>
          {help}
        </p>
      ) : null}
    </div>
  );
}
