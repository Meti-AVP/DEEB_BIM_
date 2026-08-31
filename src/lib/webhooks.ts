import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { z } from "zod";
import type { PurchaseStatus } from "@/db/schema";

export function hmacHex(secret: string, raw: string): string {
  return createHmac("sha256", secret).update(raw).digest("hex");
}

export function safeEqualHex(a: string, b: string): boolean {
  try {
    const ba = Buffer.from(a, "hex");
    const bb = Buffer.from(b, "hex");
    return ba.length > 0 && ba.length === bb.length && timingSafeEqual(ba, bb);
  } catch {
    return false;
  }
}

/** Generic PRD contract: `X-DEEB-Signature: sha256=<hex>` over the exact raw body. */
export function verifyDeebSignature(raw: string, header: string | null, secret: string | undefined): { ok: boolean; reason?: string } {
  if (!secret) return { ok: false, reason: "secret_not_configured" };
  if (!header) return { ok: false, reason: "missing_signature" };
  const hex = header.replace(/^sha256=/i, "").trim();
  return safeEqualHex(hmacHex(secret, raw), hex) ? { ok: true } : { ok: false, reason: "invalid_signature" };
}

/** Lemon Squeezy: `X-Signature: <hex>` HMAC-SHA256 of the raw body with the webhook signing secret. */
export function verifyLemonSignature(raw: string, header: string | null, secret: string | undefined): { ok: boolean; reason?: string } {
  if (!secret) return { ok: false, reason: "secret_not_configured" };
  if (!header) return { ok: false, reason: "missing_signature" };
  return safeEqualHex(hmacHex(secret, raw), header.trim()) ? { ok: true } : { ok: false, reason: "invalid_signature" };
}

/** Timestamp tolerance (replay protection). Accepts ISO-8601 or unix seconds/millis. Missing → rejected. */
export function withinTolerance(value: string | null, toleranceSec = 300): boolean {
  if (!value) return false;
  let t: number;
  if (/^\d+$/.test(value)) t = value.length > 11 ? Number(value) : Number(value) * 1000;
  else t = Date.parse(value);
  if (!Number.isFinite(t)) return false;
  return Math.abs(Date.now() - t) <= toleranceSec * 1000;
}

export const orderSchema = z.object({
  order_id: z.string().min(1).max(200),
  email: z.string().email().max(320).optional().nullable(),
  addin_slug: z.string().min(1).max(120),
  amount: z.union([z.number(), z.string()]).optional().nullable(),
  currency: z.string().min(3).max(8).optional().nullable(),
  license_status: z.string().min(1).max(40),
  click_id: z.string().max(120).optional().nullable(),
  purchased_at: z.string().min(1),
  external_platform: z.string().min(1).max(80),
  event_id: z.string().max(200).optional().nullable(),
  event_time: z.string().optional().nullable(),
  customer_ref: z.string().max(200).optional().nullable(),
  is_test: z.boolean().optional(),
  /** provider-side product/variant id — trusted over `addin_slug` when it maps to a known add-in */
  variant_id: z.string().max(120).optional().nullable(),
});
export type OrderPayload = z.infer<typeof orderSchema>;

export function normalizeStatus(input: string): PurchaseStatus {
  const s = input.toLowerCase();
  if (["active", "paid", "completed", "complete", "on_trial", "trial", "success", "succeeded"].includes(s)) return "active";
  if (["refunded", "partially_refunded", "refund"].includes(s)) return "refunded";
  if (["cancelled", "canceled"].includes(s)) return "cancelled";
  if (["expired", "past_due"].includes(s)) return "expired";
  if (["revoked", "disabled", "inactive", "unpaid"].includes(s)) return "revoked";
  if (["pending", "processing"].includes(s)) return "pending";
  return "active";
}

export function toAmount(v: number | string | null | undefined): string | null {
  if (v === null || v === undefined || v === "") return null;
  const n = typeof v === "number" ? v : Number(v);
  return Number.isFinite(n) ? n.toFixed(2) : null;
}

/* ───────── Lemon Squeezy payload → generic order ───────── */
const lsSchema = z.object({
  meta: z.object({
    event_name: z.string(),
    custom_data: z.record(z.string(), z.unknown()).optional().nullable(),
    webhook_id: z.string().optional().nullable(),
  }),
  data: z.object({
    id: z.string(),
    type: z.string(),
    attributes: z.record(z.string(), z.unknown()),
  }),
});

export function lemonToOrder(json: unknown): { order: OrderPayload; eventName: string } | { error: string } {
  const parsed = lsSchema.safeParse(json);
  if (!parsed.success) return { error: "invalid_payload" };
  const { meta, data } = parsed.data;
  const a = data.attributes as Record<string, unknown>;
  const custom = (meta.custom_data || {}) as Record<string, unknown>;
  const str = (v: unknown) => (typeof v === "string" ? v : typeof v === "number" ? String(v) : undefined);

  const eventName = meta.event_name;
  const isOrder = data.type === "orders";
  const isSub = data.type === "subscriptions";
  const isLicense = data.type === "license-keys";
  const orderId = isOrder ? data.id : str(a.order_id) || data.id;

  let status = "active";
  if (isOrder) status = str(a.status) || "paid"; // paid | pending | failed | refunded
  if (isSub) status = str(a.status) || "active"; // active | cancelled | expired | past_due | unpaid | on_trial | paused
  if (isLicense) status = str(a.status) || "active"; // active | inactive | disabled | expired
  if (eventName === "order_refunded") status = "refunded";
  if (eventName === "subscription_cancelled") status = "cancelled";
  if (eventName === "subscription_expired") status = "expired";
  if (isOrder && status === "failed") status = "revoked";

  const firstItem = (a.first_order_item as Record<string, unknown> | undefined) || undefined;
  const variantId = str(a.variant_id) || str(firstItem?.variant_id);
  const slug = str(custom.addin_slug) || `ls-variant:${variantId || "unknown"}`;
  const amountRaw = a.total_usd ?? a.total ?? a.subtotal_usd;
  const amount = typeof amountRaw === "number" ? amountRaw / 100 : undefined;

  const order: OrderPayload = {
    order_id: `ls_${orderId}`,
    email: str(a.user_email) || null,
    addin_slug: slug,
    amount: amount ?? null,
    currency: str(a.currency) || "USD",
    license_status: status,
    click_id: str(custom.deeb_click_id) || null,
    purchased_at: str(a.created_at) || new Date().toISOString(),
    external_platform: "lemonsqueezy",
    event_id: meta.webhook_id || `${eventName}:${data.id}:${str(a.updated_at) || ""}`,
    event_time: str(a.updated_at) || null,
    customer_ref: str(custom.deeb_customer_ref) || null,
    is_test: a.test_mode === true,
    variant_id: variantId || null,
  };
  return { order, eventName };
}
