"use client";
import { useActionState } from "react";
import { useLocale } from "@/components/site/LocaleProvider";
import { Icon } from "@/components/site/Icons";
import { sendTestOrder, type TestOrderData } from "@/lib/actions/admin/integration";
import type { ActionState } from "@/lib/actions/admin/shared";
import { ActionToast } from "./Toast";

export function TestOrderForm({ products }: { products: { slug: string; nameEn: string; nameAr: string }[] }) {
  const { locale, dict } = useLocale();
  const [state, action, pending] = useActionState(sendTestOrder, { ok: false } as ActionState<TestOrderData>);
  const a = dict.admin;
  const matchLabel: Record<string, string> = { click: a.purchases.matchClick, email: a.purchases.matchEmail, manual: a.purchases.matchManual, unmatched: a.purchases.matchNone };
  return (
    <form action={action} className="space-y-4">
      <p className="text-[13.5px] text-fg-3">{a.integrationUi.testHint}</p>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
        <div className="flex-1">
          <label htmlFor="test-addin" className="label">
            {a.integrationUi.testProduct}
          </label>
          <select id="test-addin" name="addinSlug" className="select" required disabled={products.length === 0}>
            {products.length === 0 ? <option value="">{a.integrationUi.noProducts}</option> : null}
            {products.map((p) => (
              <option key={p.slug} value={p.slug}>
                {locale === "ar" && p.nameAr ? p.nameAr : p.nameEn}
              </option>
            ))}
          </select>
        </div>
        <button type="submit" className="btn btn-secondary shrink-0" disabled={pending || products.length === 0} aria-busy={pending}>
          <Icon name="bolt" size={16} />
          {pending ? a.ui.working : a.integrationUi.testSend}
        </button>
      </div>
      <ActionToast state={state} vars={{ match: matchLabel[state.data?.matchStatus ?? ""] ?? state.data?.matchStatus ?? "" }} inline />
      {state.ok && state.data ? (
        <p className="text-[13px] text-fg-3">
          <span className="code" dir="ltr">{state.data.orderId}</span>
          {state.data.warnings.length ? <span className="ms-2 text-warn">{state.data.warnings.join(", ")}</span> : null}
        </p>
      ) : null}
    </form>
  );
}
