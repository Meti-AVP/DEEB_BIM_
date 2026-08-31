import { NextResponse } from "next/server";
import { createHash } from "node:crypto";
import { logWebhook, seenProviderEvent, upsertOrder } from "@/lib/data/purchases";
import { orderSchema, verifyDeebSignature, withinTolerance } from "@/lib/webhooks";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX_BYTES = 64 * 1024;
const PROVIDER = "deeb";
const NO_STORE = { "cache-control": "no-store" };

const CONTRACT = {
  method: "POST",
  headers: {
    "content-type": "application/json",
    "x-deeb-signature": "sha256=<hex HMAC-SHA256 of the raw body using DEEB_WEBHOOK_SECRET>",
    "x-deeb-event-time": "required ISO-8601 or unix timestamp of the delivery; rejected if missing or more than 5 minutes off",
  },
  body: {
    order_id: "string (required, unique per provider)",
    email: "string | null",
    addin_slug: "string (required)",
    amount: "number | string | null",
    currency: "string | null (ISO 4217)",
    license_status: "active | paid | pending | refunded | cancelled | expired | revoked",
    click_id: "string | null (deeb_click_id passed on the redirect)",
    purchased_at: "ISO-8601 string (required)",
    external_platform: "string (required, e.g. lemonsqueezy)",
    event_id: "string | null (idempotency key; when omitted the SHA-256 of the raw body is used)",
    variant_id: "string | null (store variant id; resolved against the add-in's Lemon Squeezy variant id before addin_slug)",
    event_time: "string | null",
    customer_ref: "string | null",
    is_test: "boolean",
  },
  responses: { 200: "{ ok, created, matchStatus, warnings } or { ok, duplicate }", 400: "invalid payload / stale", 401: "bad signature", 413: "body too large" },
};

export async function GET() {
  return NextResponse.json({ ok: false, error: "method_not_allowed", contract: CONTRACT }, { status: 405, headers: { ...NO_STORE, allow: "POST" } });
}

export async function POST(req: Request) {
  let raw: string;
  try {
    raw = await req.text();
  } catch {
    return NextResponse.json({ ok: false, error: "unreadable_body" }, { status: 400, headers: NO_STORE });
  }
  if (Buffer.byteLength(raw, "utf8") > MAX_BYTES) {
    await logWebhook({ provider: PROVIDER, outcome: "rejected", reason: "payload_too_large" });
    return NextResponse.json({ ok: false, error: "payload_too_large" }, { status: 413, headers: NO_STORE });
  }

  const sig = verifyDeebSignature(raw, req.headers.get("x-deeb-signature"), process.env.DEEB_WEBHOOK_SECRET);
  if (!sig.ok) {
    await logWebhook({ provider: PROVIDER, outcome: "rejected", reason: sig.reason ?? "invalid_signature" });
    return NextResponse.json({ ok: false, error: "unauthorized" }, { status: 401, headers: NO_STORE });
  }
  if (!withinTolerance(req.headers.get("x-deeb-event-time"))) {
    await logWebhook({ provider: PROVIDER, outcome: "rejected", reason: "stale" });
    return NextResponse.json({ ok: false, error: "stale" }, { status: 400, headers: NO_STORE });
  }

  let json: unknown;
  try {
    json = JSON.parse(raw);
  } catch {
    await logWebhook({ provider: PROVIDER, outcome: "rejected", reason: "invalid_json" });
    return NextResponse.json({ ok: false, error: "invalid_json" }, { status: 400, headers: NO_STORE });
  }
  const parsed = orderSchema.safeParse(json);
  if (!parsed.success) {
    const errors = parsed.error.issues.slice(0, 20).map((i) => ({ path: i.path.map(String).join("."), message: i.message }));
    await logWebhook({ provider: PROVIDER, outcome: "rejected", reason: "invalid_payload" });
    return NextResponse.json({ ok: false, error: "invalid_payload", errors }, { status: 400, headers: NO_STORE });
  }
  // Namespace is always "deeb" for this endpoint: a generic-secret sender must never write into the
  // Lemon Squeezy (or test) namespace. `external_platform` is preserved in rawMeta by upsertOrder.
  const provider = PROVIDER;
  const order = { ...parsed.data, event_id: parsed.data.event_id || `sha256:${createHash("sha256").update(raw).digest("hex")}` };

  try {
    if (await seenProviderEvent(provider, order.event_id)) {
      await logWebhook({ provider, outcome: "duplicate", reason: "replay", eventId: order.event_id, orderId: order.order_id });
      return NextResponse.json({ ok: true, duplicate: true }, { status: 200, headers: NO_STORE });
    }
    const result = await upsertOrder(order, { source: "webhook", provider });
    await logWebhook({ provider, outcome: "accepted", eventId: order.event_id, orderId: order.order_id, reason: result.warnings.join(",") || undefined });
    return NextResponse.json({ ok: true, created: result.created, matchStatus: result.matchStatus, warnings: result.warnings }, { status: 200, headers: NO_STORE });
  } catch (e) {
    console.error("[webhook:deeb] error", e instanceof Error ? e.message : "unknown");
    await logWebhook({ provider, outcome: "error", reason: e instanceof Error ? e.message.slice(0, 200) : "unknown", eventId: order.event_id, orderId: order.order_id });
    return NextResponse.json({ ok: false, error: "internal_error" }, { status: 500, headers: NO_STORE });
  }
}
