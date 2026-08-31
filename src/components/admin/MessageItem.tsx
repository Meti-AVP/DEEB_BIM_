"use client";
import { useId, useState } from "react";
import { useLocale } from "@/components/site/LocaleProvider";
import { Icon } from "@/components/site/Icons";
import { setMessageStatus } from "@/lib/actions/admin/messages";
import { fmtDateTime } from "@/i18n/config";
import type { MessageStatus } from "@/db/schema";
import { ActionForm } from "./ActionForm";
import { StatusBadge } from "./StatusBadge";
import { cn, truncate } from "@/lib/utils";

export type MessageRow = { id: string; name: string; email: string; subject: string; body: string; addinSlug: string | null; status: MessageStatus; createdAt: string };

export function MessageItem({ m }: { m: MessageRow }) {
  const { locale, dict } = useLocale();
  const [open, setOpen] = useState(false);
  const id = useId();
  const a = dict.admin;
  const subject = m.subject || a.messagesUi.noSubject;
  const mailto = `mailto:${encodeURIComponent(m.email)}?subject=${encodeURIComponent(`Re: ${m.subject || "DEEB BIM"}`)}`;
  return (
    <li className={cn("card transition-colors", m.status === "new" && "border-cyan-400/25")}>
      <button type="button" className="flex w-full items-start gap-3 p-4 text-start sm:p-5" aria-expanded={open} aria-controls={id} onClick={() => setOpen((v) => !v)}>
        <span className={cn("mt-1 grid h-9 w-9 shrink-0 place-items-center rounded-full border font-display text-sm font-bold", m.status === "new" ? "border-cyan-400/30 bg-cyan-400/10 text-cyan-300" : "border-brand-400/20 bg-brand-500/10 text-brand-300")} aria-hidden="true">
          {m.name.trim().charAt(0).toUpperCase() || "?"}
        </span>
        <span className="min-w-0 flex-1">
          <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <span className="font-semibold text-fg">{m.name}</span>
            <span className="text-[12.5px] text-fg-3" dir="ltr">
              {m.email}
            </span>
            {m.addinSlug ? <span className="badge badge-muted font-mono text-[11px]" dir="ltr">{m.addinSlug}</span> : null}
          </span>
          <span className="mt-1 block truncate text-[14.5px] text-fg-2">{subject}</span>
          {!open ? <span className="mt-1 block truncate text-[13px] text-fg-3">{truncate(m.body, 140)}</span> : null}
        </span>
        <span className="flex shrink-0 flex-col items-end gap-1.5">
          <time className="text-[12px] text-fg-3 tnum" dateTime={m.createdAt}>
            {fmtDateTime(locale, m.createdAt)}
          </time>
          <Icon name="chevron" size={16} className={cn("text-fg-4 transition-transform", open && "rotate-180")} />
        </span>
      </button>
      <div id={id} hidden={!open} className="border-t border-[var(--line-1)] px-4 pb-4 sm:px-5 sm:pb-5">
        <p className="mt-4 whitespace-pre-wrap text-[14.5px] leading-relaxed text-fg-2 bidi-plain">{m.body}</p>
        <div className="mt-4 flex flex-wrap items-center gap-2">
          <a href={mailto} className="btn btn-primary btn-sm">
            <Icon name="mail" size={15} />
            {a.messages.reply}
          </a>
          {m.status === "new" ? (
            <ActionForm action={setMessageStatus} fields={{ id: m.id, status: "read" }}>
              <Icon name="check" size={15} />
              {a.messages.markRead}
            </ActionForm>
          ) : null}
          {m.status !== "archived" ? (
            <ActionForm action={setMessageStatus} fields={{ id: m.id, status: "archived" }} buttonClassName="btn btn-ghost btn-sm">
              <Icon name="inbox" size={15} />
              {a.messages.archive}
            </ActionForm>
          ) : (
            <ActionForm action={setMessageStatus} fields={{ id: m.id, status: "read" }} buttonClassName="btn btn-ghost btn-sm">
              <Icon name="refresh" size={15} />
              {a.messages.unarchive}
            </ActionForm>
          )}
          <span className="ms-auto">
            <StatusBadge dict={dict} kind="message" value={m.status} />
          </span>
        </div>
      </div>
    </li>
  );
}
