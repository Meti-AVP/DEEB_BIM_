"use client";
import Image from "next/image";
import { useId, useRef, useState, type DragEvent } from "react";
import { Icon } from "@/components/site/Icons";
import { useDict } from "@/components/site/LocaleProvider";
import { cn } from "@/lib/utils";

export type GalleryValue = { url: string; alt?: string };

const MAX = 4 * 1024 * 1024;
const TYPES = ["image/jpeg", "image/png", "image/webp", "image/gif"];

export async function uploadImage(file: File): Promise<{ url: string } | { error: string }> {
  if (file.size > MAX) return { error: "fileTooLarge" };
  if (!TYPES.includes(file.type)) return { error: "fileType" };
  const fd = new FormData();
  fd.set("file", file);
  try {
    const res = await fetch("/api/admin/upload", { method: "POST", body: fd });
    if (res.status === 503) return { error: "blobMissing" };
    if (res.status === 413) return { error: "fileTooLarge" };
    if (res.status === 415) return { error: "fileType" };
    if (!res.ok) return { error: "uploadFailed" };
    const json = (await res.json()) as { url: string };
    return { url: json.url };
  } catch {
    return { error: "uploadFailed" };
  }
}

function Dropzone({ onFiles, busy, multiple }: { onFiles: (files: File[]) => void; busy: boolean; multiple?: boolean }) {
  const dict = useDict();
  const inputRef = useRef<HTMLInputElement>(null);
  const [drag, setDrag] = useState(false);
  const id = useId();
  function onDrop(e: DragEvent<HTMLDivElement>) {
    e.preventDefault();
    setDrag(false);
    const files = Array.from(e.dataTransfer.files || []);
    if (files.length) onFiles(multiple ? files : files.slice(0, 1));
  }
  return (
    <div
      className="dropzone"
      data-drag={drag}
      onDragOver={(e) => {
        e.preventDefault();
        setDrag(true);
      }}
      onDragLeave={() => setDrag(false)}
      onDrop={onDrop}
      onClick={() => inputRef.current?.click()}
      onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && (e.preventDefault(), inputRef.current?.click())}
      role="button"
      tabIndex={0}
      aria-busy={busy}
      aria-labelledby={`${id}-label`}
    >
      <input ref={inputRef} type="file" accept={TYPES.join(",")} multiple={multiple} className="sr-only" tabIndex={-1} onChange={(e) => e.target.files && onFiles(Array.from(e.target.files))} />
      <span className="mx-auto mb-2 grid h-9 w-9 place-items-center rounded-full bg-brand-500/15 text-brand-300">
        <Icon name={busy ? "refresh" : "upload"} size={17} className={busy ? "animate-spin" : undefined} />
      </span>
      <span id={`${id}-label`} className="block font-medium text-fg-2">
        {busy ? dict.admin.products.uploading : dict.admin.media.dropHint}
      </span>
      <span className="mt-1 block text-[12px]">{dict.admin.productForm.uploadHint}</span>
    </div>
  );
}

function Thumb({ url, alt }: { url: string; alt: string }) {
  return (
    <div className="relative aspect-[16/10] w-full overflow-hidden rounded-xl border border-[var(--line-1)] bg-surface-1">
      <Image src={url} alt={alt} fill unoptimized sizes="320px" className="object-cover" />
    </div>
  );
}

function errorText(dict: ReturnType<typeof useDict>, code: string | null) {
  if (!code) return null;
  const p = dict.admin.productForm;
  return code === "blobMissing" ? p.blobMissing : code === "fileTooLarge" ? p.fileTooLarge : code === "fileType" ? p.fileType : p.uploadFailed;
}

/** Single image (cover / logo / photo) with alt text. Controlled. */
export function SingleImageField({ name, altName, value, alt, onChange, label, hint }: {
  name: string;
  altName?: string;
  value: string;
  alt?: string;
  onChange: (next: { url: string; alt?: string }) => void;
  label: string;
  hint?: string;
}) {
  const dict = useDict();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [paste, setPaste] = useState("");
  const id = useId();
  async function onFiles(files: File[]) {
    const f = files[0];
    if (!f) return;
    setBusy(true);
    setError(null);
    const r = await uploadImage(f);
    setBusy(false);
    if ("error" in r) setError(r.error);
    else onChange({ url: r.url, alt });
  }
  return (
    <div>
      <p className="label">{label}</p>
      <input type="hidden" name={name} value={value} />
      {value ? (
        <div className="grid gap-3 sm:grid-cols-[220px_1fr]">
          <Thumb url={value} alt={alt || ""} />
          <div className="space-y-3">
            {altName ? (
              <div>
                <label htmlFor={`${id}-alt`} className="label">
                  {dict.admin.productForm.altText}
                </label>
                <input id={`${id}-alt`} name={altName} className="input" value={alt ?? ""} onChange={(e) => onChange({ url: value, alt: e.target.value })} maxLength={200} />
              </div>
            ) : null}
            <p className="code break-all text-[11.5px]" dir="ltr">
              {value}
            </p>
            <button type="button" className="btn btn-ghost btn-sm text-danger" onClick={() => onChange({ url: "", alt: "" })}>
              <Icon name="trash" size={15} />
              {dict.admin.products.remove}
            </button>
          </div>
        </div>
      ) : (
        <div className="space-y-3">
          <Dropzone onFiles={onFiles} busy={busy} />
          <div className="flex flex-col gap-2 sm:flex-row">
            <input className="input h-11" placeholder={dict.admin.productForm.pasteUrl} value={paste} onChange={(e) => setPaste(e.target.value)} dir="ltr" aria-label={dict.admin.productForm.pasteUrl} />
            <button
              type="button"
              className="btn btn-secondary btn-sm shrink-0"
              disabled={!/^https?:\/\//i.test(paste.trim())}
              onClick={() => {
                onChange({ url: paste.trim(), alt });
                setPaste("");
              }}
            >
              {dict.admin.productForm.add}
            </button>
          </div>
        </div>
      )}
      {error ? (
        <p className="field-error" role="alert">
          {errorText(dict, error)}
        </p>
      ) : hint ? (
        <p className="help">{hint}</p>
      ) : null}
    </div>
  );
}

/** Multi-image gallery with alt text and reorder. Controlled; serializes to `url | alt` lines. */
export function GalleryField({ name, value, onChange, label, hint }: { name: string; value: GalleryValue[]; onChange: (next: GalleryValue[]) => void; label: string; hint?: string }) {
  const dict = useDict();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [paste, setPaste] = useState("");
  const serialized = value.map((g) => (g.alt ? `${g.url} | ${g.alt}` : g.url)).join("\n");

  async function onFiles(files: File[]) {
    setBusy(true);
    setError(null);
    const next = [...value];
    for (const f of files.slice(0, 10)) {
      const r = await uploadImage(f);
      if ("error" in r) {
        setError(r.error);
        break;
      }
      next.push({ url: r.url });
    }
    setBusy(false);
    onChange(next);
  }
  function move(i: number, dir: -1 | 1) {
    const j = i + dir;
    if (j < 0 || j >= value.length) return;
    const next = [...value];
    [next[i], next[j]] = [next[j], next[i]];
    onChange(next);
  }
  return (
    <div>
      <p className="label">{label}</p>
      <input type="hidden" name={name} value={serialized} />
      {value.length ? (
        <ul className="mb-3 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {value.map((g, i) => (
            <li key={`${g.url}-${i}`} className="card-solid rounded-xl border border-[var(--line-1)] p-2.5">
              <Thumb url={g.url} alt={g.alt || ""} />
              <input className="input mt-2 h-10 text-[13px]" placeholder={dict.admin.productForm.altText} value={g.alt ?? ""} onChange={(e) => onChange(value.map((x, k) => (k === i ? { ...x, alt: e.target.value } : x)))} maxLength={200} aria-label={`${dict.admin.productForm.altText} ${i + 1}`} />
              <div className="mt-2 flex items-center justify-between">
                <div className="flex gap-1">
                  <button type="button" className="btn btn-ghost btn-icon h-9 w-9" onClick={() => move(i, -1)} disabled={i === 0} aria-label={dict.admin.productForm.moveUp}>
                    <Icon name="arrow" size={15} className="rotate-180 rtl:-scale-x-100" />
                  </button>
                  <button type="button" className="btn btn-ghost btn-icon h-9 w-9" onClick={() => move(i, 1)} disabled={i === value.length - 1} aria-label={dict.admin.productForm.moveDown}>
                    <Icon name="arrow" size={15} className="rtl:-scale-x-100" />
                  </button>
                </div>
                <button type="button" className="btn btn-ghost btn-sm text-danger" onClick={() => onChange(value.filter((_, k) => k !== i))}>
                  <Icon name="trash" size={14} />
                  {dict.admin.products.remove}
                </button>
              </div>
            </li>
          ))}
        </ul>
      ) : null}
      <Dropzone onFiles={onFiles} busy={busy} multiple />
      <div className={cn("mt-3 flex flex-col gap-2 sm:flex-row")}>
        <input className="input h-11" placeholder={dict.admin.productForm.pasteUrl} value={paste} onChange={(e) => setPaste(e.target.value)} dir="ltr" aria-label={dict.admin.productForm.pasteUrl} />
        <button
          type="button"
          className="btn btn-secondary btn-sm shrink-0"
          disabled={!/^https?:\/\//i.test(paste.trim())}
          onClick={() => {
            onChange([...value, { url: paste.trim() }]);
            setPaste("");
          }}
        >
          {dict.admin.productForm.add}
        </button>
      </div>
      {error ? (
        <p className="field-error" role="alert">
          {errorText(dict, error)}
        </p>
      ) : hint ? (
        <p className="help">{hint}</p>
      ) : null}
    </div>
  );
}
