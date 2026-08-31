"use client";
import { useActionState, useState } from "react";
import { useLocale } from "@/components/site/LocaleProvider";
import { Icon } from "@/components/site/Icons";
import { runImport, validateImport, type ImportData } from "@/lib/actions/admin/purchases";
import type { ActionState } from "@/lib/actions/admin/shared";
import { fmtNumber } from "@/i18n/config";
import { ActionToast } from "./Toast";
import { TableWrap, Td, Th } from "./DataTable";
import { cn } from "@/lib/utils";

export function ImportForm() {
  const { locale, dict } = useLocale();
  const [json, setJson] = useState("");
  const [vState, validate, validating] = useActionState(validateImport, { ok: false } as ActionState<ImportData>);
  const [iState, run, importing] = useActionState(runImport, { ok: false } as ActionState<ImportData>);
  const a = dict.admin;
  const latest = (iState.stamp ?? 0) > (vState.stamp ?? 0) ? iState : vState;
  const data = latest.ok ? latest.data : undefined;
  const canImport = vState.ok && vState.data && vState.data.valid > 0 && (iState.stamp ?? 0) < (vState.stamp ?? 0);
  const vars = data ? { valid: fmtNumber(locale, data.valid), total: fmtNumber(locale, data.total), created: fmtNumber(locale, data.created ?? 0), updated: fmtNumber(locale, data.updated ?? 0), errors: fmtNumber(locale, data.errors ?? 0) } : undefined;

  return (
    <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
      <form className="card space-y-4 p-5 sm:p-6">
        <label htmlFor="import-json" className="label">
          JSON
        </label>
        <textarea id="import-json" name="json" className={cn("textarea min-h-[320px] font-mono text-[13px]", latest.errors?.json && "border-danger")} value={json} onChange={(e) => setJson(e.target.value)} placeholder={a.purchasesUi.importPlaceholder} dir="ltr" spellCheck={false} aria-invalid={latest.errors?.json ? true : undefined} />
        <p className="help">{a.purchases.importHint}</p>
        <div className="flex flex-wrap gap-2">
          <button type="submit" formAction={validate} className="btn btn-secondary" disabled={validating || importing || !json.trim()} aria-busy={validating}>
            <Icon name="check" size={16} />
            {validating ? a.ui.working : a.purchases.preview}
          </button>
          <button type="submit" formAction={run} className="btn btn-primary" disabled={!canImport || importing || validating} aria-busy={importing}>
            <Icon name="upload" size={16} />
            {importing ? a.ui.working : a.purchases.importRun}
          </button>
        </div>
        <ActionToast state={latest} vars={vars} inline />
      </form>

      <div className="card p-5 sm:p-6">
        <h2 className="font-display text-lg font-bold">{data?.phase === "imported" ? a.purchases.importRun : a.purchases.preview}</h2>
        {!data ? (
          <p className="mt-3 text-[13.5px] text-fg-3">{a.purchases.importHint}</p>
        ) : (
          <>
            <div className="mt-3 flex flex-wrap gap-2">
              <span className="badge badge-success">{a.purchasesUi.valid}: {fmtNumber(locale, data.valid)}</span>
              <span className={cn("badge", data.total - data.valid ? "badge-danger" : "badge-muted")}>{a.purchasesUi.invalid}: {fmtNumber(locale, data.total - data.valid)}</span>
              {data.phase === "imported" ? (
                <>
                  <span className="badge badge-cyan">{a.purchasesUi.resultCreated}: {fmtNumber(locale, data.created ?? 0)}</span>
                  <span className="badge">{a.purchasesUi.resultUpdated}: {fmtNumber(locale, data.updated ?? 0)}</span>
                  <span className={cn("badge", data.errors ? "badge-danger" : "badge-muted")}>{a.purchasesUi.resultErrors}: {fmtNumber(locale, data.errors ?? 0)}</span>
                </>
              ) : null}
            </div>
            <div className="mt-4 max-h-[420px] overflow-auto">
              <TableWrap>
                <thead>
                  <tr>
                    <Th>#</Th>
                    <Th>{a.purchases.order}</Th>
                    <Th>{dict.common.status}</Th>
                    <Th>{a.purchases.match}</Th>
                  </tr>
                </thead>
                <tbody>
                  {data.rows.map((r) => (
                    <tr key={r.index} data-warn={!r.ok}>
                      <Td label={a.purchasesUi.row}><span className="tnum">{r.index + 1}</span></Td>
                      <Td label={a.purchases.order}><span className="code" dir="ltr">{r.orderId ?? "—"}</span></Td>
                      <Td label={dict.common.status}>
                        {r.ok ? (
                          <span className="badge badge-success">{r.result === "created" ? a.purchasesUi.resultCreated : r.result === "updated" ? a.purchasesUi.resultUpdated : a.purchasesUi.valid}</span>
                        ) : (
                          <span className="text-[12.5px] text-danger" dir="ltr">
                            {r.error ?? a.purchasesUi.invalid}
                          </span>
                        )}
                      </Td>
                      <Td label={a.purchases.match}>{r.match ?? "—"}</Td>
                    </tr>
                  ))}
                </tbody>
              </TableWrap>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
