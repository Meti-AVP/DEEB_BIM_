import { NextResponse } from "next/server";
import { db } from "@/db";
import { media } from "@/db/schema";
import { AuthError, requireAdmin } from "@/lib/auth/session";
import { assertSameOrigin } from "@/lib/security";
import { audit } from "@/lib/audit";
import { slugify } from "@/lib/utils";

export const runtime = "nodejs";

const MAX_BYTES = 4 * 1024 * 1024;
const ALLOWED: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "image/gif": "gif" };

function sniff(buf: Uint8Array): string | null {
  if (buf.length < 12) return null;
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return "image/jpeg";
  if (buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) return "image/png";
  if (buf[0] === 0x47 && buf[1] === 0x49 && buf[2] === 0x46 && buf[3] === 0x38) return "image/gif";
  if (buf[0] === 0x52 && buf[1] === 0x49 && buf[2] === 0x46 && buf[3] === 0x46 && buf[8] === 0x57 && buf[9] === 0x45 && buf[10] === 0x42 && buf[11] === 0x50) return "image/webp";
  return null;
}

export async function POST(req: Request) {
  let admin;
  try {
    if (!(await assertSameOrigin())) throw new AuthError("forbidden");
    admin = await requireAdmin();
  } catch (e) {
    const code = e instanceof AuthError ? e.code : "forbidden";
    return NextResponse.json({ error: code }, { status: code === "unauthenticated" ? 401 : 403 });
  }
  if (!process.env.BLOB_READ_WRITE_TOKEN) {
    return NextResponse.json({ error: "blob_not_configured" }, { status: 503 });
  }
  let form: FormData;
  try {
    form = await req.formData();
  } catch {
    return NextResponse.json({ error: "invalid_form" }, { status: 400 });
  }
  const file = form.get("file");
  if (!(file instanceof File)) return NextResponse.json({ error: "no_file" }, { status: 400 });
  if (file.size > MAX_BYTES) return NextResponse.json({ error: "too_large" }, { status: 413 });
  const buf = new Uint8Array(await file.arrayBuffer());
  const detected = sniff(buf);
  if (!detected || !ALLOWED[detected]) return NextResponse.json({ error: "bad_type" }, { status: 415 });

  const base = slugify(file.name.replace(/\.[a-z0-9]+$/i, "")) || "image";
  const year = new Date().getFullYear();
  const pathname = `deebbim/${year}/${base}.${ALLOWED[detected]}`;
  try {
    const { put } = await import("@vercel/blob");
    const blob = await put(pathname, Buffer.from(buf), { access: "public", addRandomSuffix: true, contentType: detected });
    const alt = String(form.get("alt") || "").slice(0, 200) || null;
    const [row] = await db
      .insert(media)
      .values({ url: blob.url, pathname: blob.pathname, contentType: detected, size: file.size, alt })
      .returning({ id: media.id });
    await audit({ actorId: admin.id, actorEmail: admin.email, action: "media.upload", target: row?.id ?? null, meta: { pathname: blob.pathname, size: file.size } });
    return NextResponse.json({ id: row?.id, url: blob.url, pathname: blob.pathname, size: file.size, contentType: detected });
  } catch (e) {
    console.error("[upload]", e);
    return NextResponse.json({ error: "upload_failed" }, { status: 500 });
  }
}
