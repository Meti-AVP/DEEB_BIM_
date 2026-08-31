import "server-only";
import { and, desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { addins, purchaseClicks, purchases, users, webhookLogs, type MatchStatus, type Purchase } from "@/db/schema";
import { normalizeStatus, toAmount, type OrderPayload } from "@/lib/webhooks";
import { recordEvent } from "@/lib/audit";
import { normalizeEmail } from "@/lib/utils";

function parseTime(v: unknown): number | null {
  if (typeof v !== "string" || !v) return null;
  const t = Date.parse(v);
  return Number.isFinite(t) ? t : null;
}
/** true when the incoming event is strictly older than the one already stored */
function isOlderEvent(incoming: string | null | undefined, stored: unknown): boolean {
  const a = parseTime(incoming);
  const b = parseTime(stored);
  return a !== null && b !== null && a < b;
}

export type UpsertResult = {
  purchase: Purchase;
  created: boolean;
  matchStatus: MatchStatus;
  warnings: string[];
};

/**
 * Idempotent order ingestion (PRD §10.5): match by click ID → email → unmatched; upsert by provider + external order id.
 * Safe to call repeatedly with the same order (updates status/amount, never duplicates).
 */
export async function upsertOrder(order: OrderPayload, opts: { source: "webhook" | "import" | "test"; provider?: string }): Promise<UpsertResult> {
  const provider = (opts.provider || order.external_platform || "external").toLowerCase();
  const warnings: string[] = [];
  const emailNorm = order.email ? normalizeEmail(order.email) : null;
  const purchasedAt = new Date(order.purchased_at);
  const status = normalizeStatus(order.license_status);

  // 1) product — the store's variant id is authoritative (buyers can edit checkout custom data, not the variant)
  let addinRow: { id: string; slug: string } | undefined;
  if (order.variant_id) {
    addinRow = (await db.select({ id: addins.id, slug: addins.slug }).from(addins).where(eq(addins.lsVariantId, order.variant_id)).limit(1))[0];
    if (addinRow && addinRow.slug !== order.addin_slug) warnings.push("slug_overridden_by_variant");
  }
  if (!addinRow) addinRow = (await db.select({ id: addins.id, slug: addins.slug }).from(addins).where(eq(addins.slug, order.addin_slug)).limit(1))[0];

  // 2) click
  let click: { id: string; userId: string | null; visitorId: string | null; addinId: string } | null = null;
  if (order.click_id) {
    const rows = await db
      .select({ id: purchaseClicks.id, userId: purchaseClicks.userId, visitorId: purchaseClicks.visitorId, addinId: purchaseClicks.addinId })
      .from(purchaseClicks)
      .where(eq(purchaseClicks.id, order.click_id))
      .limit(1);
    click = rows[0] ?? null;
    if (!click) warnings.push("click_id_not_found");
  }
  if (!addinRow && click) {
    const viaClick = (await db.select({ id: addins.id, slug: addins.slug }).from(addins).where(eq(addins.id, click.addinId)).limit(1))[0];
    if (viaClick) {
      addinRow = viaClick;
      warnings.push("slug_resolved_via_click");
    }
  }
  if (!addinRow) warnings.push("unknown_addin_slug");
  // a click for a different product must not attribute its user to this order (the click id is user-editable)
  let attributedClick = click;
  if (click && addinRow && click.addinId !== addinRow.id) {
    warnings.push("click_product_mismatch");
    attributedClick = null;
  }

  // 3) user
  let userId: string | null = attributedClick?.userId ?? null;
  let matchStatus: MatchStatus = "unmatched";
  if (userId) matchStatus = "click";
  if (!userId && emailNorm) {
    const u = (await db.select({ id: users.id }).from(users).where(eq(users.emailNormalized, emailNorm)).limit(1))[0];
    if (u) {
      userId = u.id;
      matchStatus = "email";
    }
  }
  if (!userId && attributedClick?.visitorId) warnings.push("matched_visitor_only");

  const values = {
    provider,
    externalOrderId: order.order_id,
    providerEventId: order.event_id ?? null,
    clickId: order.click_id ?? null,
    userId,
    visitorId: attributedClick?.visitorId ?? null,
    addinId: addinRow?.id ?? null,
    addinSlug: addinRow?.slug ?? order.addin_slug,
    email: order.email ?? null,
    emailNormalized: emailNorm,
    amount: toAmount(order.amount),
    currency: order.currency ? order.currency.toUpperCase() : null,
    status,
    matchStatus,
    isTest: !!order.is_test || opts.source === "test",
    purchasedAt: Number.isFinite(purchasedAt.getTime()) ? purchasedAt : new Date(),
    rawMeta: {
      source: opts.source,
      external_platform: order.external_platform,
      variant_id: order.variant_id ?? null,
      customer_ref: order.customer_ref ?? null,
      event_time: order.event_time ?? null,
      warnings,
    },
    updatedAt: new Date(),
  };

  const existing = (await db.select().from(purchases).where(and(eq(purchases.provider, provider), eq(purchases.externalOrderId, order.order_id))).limit(1))[0];

  let row: Purchase;
  let created = false;
  if (existing && isOlderEvent(order.event_time, existing.rawMeta?.event_time)) {
    // out-of-order / replayed delivery: never let an older event (e.g. "active") overwrite a newer one (e.g. "refunded")
    warnings.push("stale_event_ignored");
    return { purchase: existing, created: false, matchStatus: existing.matchStatus, warnings };
  }
  if (existing) {
    // keep a manual link if an admin made one
    const keepManual = existing.matchStatus === "manual" && existing.userId;
    const [updated] = await db
      .update(purchases)
      .set({
        ...values,
        userId: keepManual ? existing.userId : values.userId ?? existing.userId,
        matchStatus: keepManual ? "manual" : values.userId ? values.matchStatus : existing.userId ? existing.matchStatus : "unmatched",
        visitorId: values.visitorId ?? existing.visitorId,
        addinId: values.addinId ?? existing.addinId,
        clickId: values.clickId ?? existing.clickId,
      })
      .where(eq(purchases.id, existing.id))
      .returning();
    row = updated;
  } else {
    const [inserted] = await db.insert(purchases).values(values).onConflictDoNothing().returning();
    if (inserted) {
      row = inserted;
      created = true;
    } else {
      // raced with another delivery — re-read
      row = (await db.select().from(purchases).where(and(eq(purchases.provider, provider), eq(purchases.externalOrderId, order.order_id))).limit(1))[0];
    }
  }

  await recordEvent({
    type: created ? "purchase_confirmed" : "purchase_updated",
    userId: row.userId,
    visitorId: row.visitorId,
    addinId: row.addinId,
    clickId: row.clickId,
    orderId: row.externalOrderId,
    meta: { provider, status: row.status, matchStatus: row.matchStatus, source: opts.source, warnings },
  });

  return { purchase: row, created, matchStatus: row.matchStatus, warnings };
}

export async function logWebhook(entry: { provider: string; outcome: "accepted" | "rejected" | "error" | "duplicate"; reason?: string; eventId?: string | null; orderId?: string | null }) {
  try {
    await db.insert(webhookLogs).values({ provider: entry.provider, outcome: entry.outcome, reason: entry.reason ?? null, eventId: entry.eventId ?? null, orderId: entry.orderId ?? null });
  } catch (e) {
    console.error("[webhook-log]", e);
  }
}

/** Replay protection: has this provider event id already been accepted? */
export async function seenProviderEvent(provider: string, eventId: string | null | undefined): Promise<boolean> {
  if (!eventId) return false;
  const rows = await db
    .select({ id: webhookLogs.id })
    .from(webhookLogs)
    .where(and(eq(webhookLogs.provider, provider), eq(webhookLogs.eventId, eventId), eq(webhookLogs.outcome, "accepted")))
    .limit(1);
  return rows.length > 0;
}

export async function listPurchasesForUser(userId: string) {
  return db
    .select({
      id: purchases.id,
      externalOrderId: purchases.externalOrderId,
      provider: purchases.provider,
      addinSlug: purchases.addinSlug,
      addinNameEn: addins.nameEn,
      addinNameAr: addins.nameAr,
      amount: purchases.amount,
      currency: purchases.currency,
      status: purchases.status,
      purchasedAt: purchases.purchasedAt,
      isTest: purchases.isTest,
    })
    .from(purchases)
    .leftJoin(addins, eq(addins.id, purchases.addinId))
    .where(eq(purchases.userId, userId))
    .orderBy(desc(purchases.purchasedAt));
}

export async function listClicksForUser(userId: string) {
  return db
    .select({
      id: purchaseClicks.id,
      addinSlug: addins.slug,
      addinNameEn: addins.nameEn,
      addinNameAr: addins.nameAr,
      createdAt: purchaseClicks.createdAt,
    })
    .from(purchaseClicks)
    .innerJoin(addins, eq(addins.id, purchaseClicks.addinId))
    .where(eq(purchaseClicks.userId, userId))
    .orderBy(desc(purchaseClicks.createdAt))
    .limit(20);
}
