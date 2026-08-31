import "server-only";
import { db } from "@/db";
import { auditLog, events, type EventType, type Utm } from "@/db/schema";

export async function audit(entry: {
  actorId?: string | null;
  actorEmail?: string | null;
  action: string;
  target?: string | null;
  outcome?: string;
  meta?: Record<string, unknown>;
}): Promise<void> {
  try {
    await db.insert(auditLog).values({
      actorId: entry.actorId ?? null,
      actorEmail: entry.actorEmail ?? null,
      action: entry.action,
      target: entry.target ?? null,
      outcome: entry.outcome ?? "ok",
      meta: entry.meta,
    });
  } catch (e) {
    console.error("[audit] failed", e);
  }
}

export async function recordEvent(e: {
  type: EventType;
  visitorId?: string | null;
  userId?: string | null;
  addinId?: string | null;
  clickId?: string | null;
  orderId?: string | null;
  path?: string | null;
  referrer?: string | null;
  utm?: Utm | null;
  meta?: Record<string, unknown>;
}): Promise<void> {
  try {
    await db.insert(events).values({
      type: e.type,
      visitorId: e.visitorId ?? null,
      userId: e.userId ?? null,
      addinId: e.addinId ?? null,
      clickId: e.clickId ?? null,
      orderId: e.orderId ?? null,
      path: e.path ?? null,
      referrer: e.referrer ?? null,
      utm: e.utm ?? null,
      meta: e.meta,
    });
  } catch (err) {
    console.error("[event] failed", err);
  }
}
