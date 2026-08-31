"use client";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useLocale } from "@/components/site/LocaleProvider";
import { Icon } from "@/components/site/Icons";
import { deleteMedia } from "@/lib/actions/admin/media";
import { fmtDateTime } from "@/i18n/config";
import { ActionForm } from "./ActionForm";
import { CopyButton } from "./CopyButton";
import { EmptyState } from "./EmptyState";
import { uploadImage } from "./ImageUploader";

export type MediaRow = { id: string; url: string; pathname: string; contentType: string; size: number; alt: string | null; createdAt: string };

function fmtSize(n: number) {
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(0)} KB`;
  return `${(n / 1024 / 1024).toFixed(2)} MB`;
}

export function MediaGrid({ items, blobConfigured }: { items: MediaRow[]; blobConfigured: boolean }) {
  const { locale, dict } = useLocale();
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const m = dict.admin.media;
  const pf = dict.admin.productForm;

  async function onFiles(files: FileList | null) {
    if (!files?.length) return;
    setBusy(true);
    setError(null);
    for (const f of Array.from(files).slice(0, 10)) {
      const r = await uploadImage(f);
      if ("error" in r) {
        setError(r.error === "blobMissing" ? pf.blobMissing : r.error === "fileTooLarge" ? pf.fileTooLarge : r.error === "fileType" ? pf.fileType : pf.uploadFailed);
        break;
      }
    }
    setBusy(false);
    router.refresh();
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-3">
        <label className={`btn btn-primary btn-sm cursor-pointer ${busy || !blobConfigured ? "pointer-events-none opacity-50" : ""}`}>
          <Icon name={busy ? "refresh" : "upload"} size={16} className={busy ? "animate-spin" : undefined} />
          {busy ? dict.admin.products.uploading : m.uploadNew}
          <input type="file" accept="image/jpeg,image/png,image/webp,image/gif" multiple className="sr-only" onChange={(e) => onFiles(e.target.files)} disabled={busy || !blobConfigured} />
        </label>
        <span className="text-[13px] text-fg-3">{pf.uploadHint}</span>
      </div>
      {!blobConfigured ? (
        <p className="flex items-start gap-2 rounded-xl border border-warn/40 bg-warn/10 px-4 py-3 text-sm text-warn" role="status">
          <Icon name="warn" size={16} className="mt-0.5 shrink-0" />
          {pf.blobMissing}
        </p>
      ) : null}
      {error ? (
        <p className="field-error" role="alert">
          {error}
        </p>
      ) : null}

      {items.length === 0 ? (
        <div className="card">
          <EmptyState icon="image" title={m.empty} hint={m.emptyHint} />
        </div>
      ) : (
        <ul className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4 2xl:grid-cols-5">
          {items.map((it) => (
            <li key={it.id} className="card card-hover overflow-hidden">
              <div className="relative aspect-[4/3] bg-surface-1">
                <Image src={it.url} alt={it.alt ?? ""} fill unoptimized sizes="(min-width:1024px) 20vw, 50vw" className="object-cover" />
              </div>
              <div className="p-3">
                <p className="truncate text-[12.5px] font-medium text-fg" dir="ltr" title={it.pathname}>
                  {it.pathname.split("/").pop()}
                </p>
                <p className="mt-0.5 text-[11.5px] text-fg-3 tnum">
                  {fmtSize(it.size)} · {fmtDateTime(locale, it.createdAt)}
                </p>
                <div className="mt-2.5 flex items-center justify-between gap-1">
                  <CopyButton value={it.url} label={dict.admin.ui.copyUrl} className="h-9 px-2.5 text-[12.5px]" />
                  <ActionForm action={deleteMedia} fields={{ id: it.id }} confirm buttonClassName="btn btn-ghost btn-sm h-9 px-2.5 text-danger" title={m.deleteConfirm}>
                    <Icon name="trash" size={14} />
                    <span className="sr-only">{dict.common.delete}</span>
                  </ActionForm>
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
