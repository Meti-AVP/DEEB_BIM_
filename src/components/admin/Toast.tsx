"use client";
import { useEffect, useState } from "react";
import { Icon } from "@/components/site/Icons";
import { useDict } from "@/components/site/LocaleProvider";
import type { ActionState } from "@/lib/actions/admin/shared";
import { messageFor } from "./messages";

/**
 * Shows a transient toast whenever an action state changes (keyed by `stamp`).
 * Also renders an inline, persistent notice when `inline` is true (for forms).
 */
export function ActionToast({ state, vars, inline }: { state: ActionState<unknown>; vars?: Record<string, string | number>; inline?: boolean }) {
  const dict = useDict();
  const [visibleStamp, setVisibleStamp] = useState<number | null>(null);
  const message = messageFor(dict, state.code, vars);

  useEffect(() => {
    if (!state.stamp) return;
    const s = state.stamp;
    const show = window.setTimeout(() => setVisibleStamp(s), 0);
    const hide = window.setTimeout(() => setVisibleStamp((cur) => (cur === s ? null : cur)), 5000);
    return () => {
      window.clearTimeout(show);
      window.clearTimeout(hide);
    };
  }, [state.stamp]);

  if (!message || !state.code) return null;
  const tone = state.ok ? "ok" : "error";
  return (
    <>
      {inline ? (
        <div role={state.ok ? "status" : "alert"} className={`flex items-start gap-2 rounded-xl border px-4 py-3 text-sm ${state.ok ? "border-success/30 bg-success/10 text-success" : "border-danger/30 bg-danger/10 text-danger"}`}>
          <Icon name={state.ok ? "check" : "warn"} size={16} className="mt-0.5 shrink-0" />
          <span>{message}</span>
        </div>
      ) : null}
      {visibleStamp && visibleStamp === state.stamp ? (
        <div className="admin-toast" data-tone={tone} role={state.ok ? "status" : "alert"}>
          <Icon name={state.ok ? "check" : "warn"} size={16} className={`mt-0.5 shrink-0 ${state.ok ? "text-success" : "text-danger"}`} />
          <span>{message}</span>
        </div>
      ) : null}
    </>
  );
}
