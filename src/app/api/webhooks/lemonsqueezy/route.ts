import { NextResponse } from "next/server";
import { logWebhook, seenProviderEvent, upsertOrder } from "@/lib/data/purchases";
import { lemonToOrder, verifyLemonSignature } from "@/lib/webhooks";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX_BYTES = 256 * 1024;
const PROVIDER = "lemonsqueezy";
const NO_STORE = { "cache-control": "no-store" };

const HANDLED = new Set([
  "order_created",
  "order_refunded",
  "subscription_created",
  "subscription_updated",
  "subscription_cancelled",
  "subscription_resumed",
  "subscription_expired",
  "subscription_paused",
  "subscription_unpaused",
  "license_key_created",
  "license_key_updated",
]);

export async function GET() {
  return NextResponse.json({ ok: false, error: "method_not_allowed", provider: PROVIDER, events: [...HANDLED] }, { status: 405, headers: { ...NO_STORE, allow: "POST" } });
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

  const sig = verifyLemonSignature(raw, req.headers.get("x-signature"), process.env.LEMONSQUEEZY_WEBHOOK_SECRET);
  if (!sig.ok) {
    await logWebhook({ provider: PROVIDER, outcome: "rejected", reason: sig.reason ?? "invalid_signature" });
    return NextResponse.json({ ok: false, error: "unauthorized" }, { status: 401, headers: NO_STORE });
  }

  let json: unknown;
  try {
    json = JSON.parse(raw);
  } catch {
    await logWebhook({ provider: PROVIDER, outcome: "rejected", reason: "invalid_json" });
    return NextResponse.json({ ok: false, error: "invalid_json" }, { status: 400, headers: NO_STORE });
  }

  const mapped = lemonToOrder(json);
  if ("error" in mapped) {
    await logWebhook({ provider: PROVIDER, outcome: "rejected", reason: mapped.error });
    return NextResponse.json({ ok: false, error: mapped.error }, { status: 400, headers: NO_STORE });
  }
  const { order, eventName } = mapped;

  if (!HANDLED.has(eventName)) {
    return NextResponse.json({ ok: true, ignored: true, event: eventName }, { status: 200, headers: NO_STORE });
  }

  try {
    if (await seenProviderEvent(PROVIDER, order.event_id)) {
      await logWebhook({ provider: PROVIDER, outcome: "duplicate", reason: "replay", eventId: order.event_id, orderId: order.order_id });
      return NextResponse.json({ ok: true, duplicate: true }, { status: 200, headers: NO_STORE });
    }
    const result = await upsertOrder(order, { source: "webhook", provider: PROVIDER });
    await logWebhook({ provider: PROVIDER, outcome: "accepted", eventId: order.event_id, orderId: order.order_id, reason: [eventName, ...result.warnings].join(",") });
    return NextResponse.json({ ok: true, event: eventName, created: result.created, matchStatus: result.matchStatus, warnings: result.warnings }, { status: 200, headers: NO_STORE });
  } catch (e) {
    console.error("[webhook:lemonsqueezy] error", e instanceof Error ? e.message : "unknown");
    await logWebhook({ provider: PROVIDER, outcome: "error", reason: e instanceof Error ? e.message.slice(0, 200) : "unknown", eventId: order.event_id, orderId: order.order_id });
    return NextResponse.json({ ok: false, error: "internal_error" }, { status: 500, headers: NO_STORE });
  }
}
