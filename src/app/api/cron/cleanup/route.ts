import { NextResponse } from "next/server";
import { randomBytes, timingSafeEqual } from "node:crypto";
import { and, eq, inArray, isNotNull, lt, or } from "drizzle-orm";
import { db } from "@/db";
import { authTokens, events, purchases, rateLimits, sessions, users, visitors, webhookLogs } from "@/db/schema";
import { audit } from "@/lib/audit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const DAY = 24 * 60 * 60 * 1000;

function authorized(header: string | null): boolean {
  const secret = process.env.CRON_SECRET;
  if (!secret || !header) return false;
  const expected = Buffer.from(`Bearer ${secret}`);
  const given = Buffer.from(header);
  return expected.length === given.length && timingSafeEqual(expected, given);
}

/** Retention sweep (runs daily via vercel.json). Idempotent; safe to trigger manually with the bearer secret. */
export async function GET(req: Request) {
  if (!authorized(req.headers.get("authorization"))) {
    return NextResponse.json({ ok: false, error: "unauthorized" }, { status: 401, headers: { "cache-control": "no-store" } });
  }
  const now = Date.now();
  const counts: Record<string, number> = {};
  const errors: string[] = [];

  const step = async (name: string, run: () => Promise<{ length: number }>) => {
    try {
      counts[name] = (await run()).length;
    } catch (e) {
      errors.push(name);
      console.error(`[cron:cleanup] ${name} failed`, e instanceof Error ? e.message : e);
    }
  };

  await step("sessions", () =>
    db
      .delete(sessions)
      .where(or(lt(sessions.expiresAt, new Date(now - 7 * DAY)), and(isNotNull(sessions.revokedAt), lt(sessions.revokedAt, new Date(now - 7 * DAY)))))
      .returning({ id: sessions.id }),
  );
  await step("rateLimits", () => db.delete(rateLimits).where(lt(rateLimits.windowStart, new Date(now - DAY))).returning({ key: rateLimits.key }));
  await step("authTokens", () => db.delete(authTokens).where(or(isNotNull(authTokens.usedAt), lt(authTokens.expiresAt, new Date(now)))).returning({ id: authTokens.id }));
  await step("analyticsEvents", () =>
    db
      .delete(events)
      .where(and(inArray(events.type, ["page_view", "addin_view"]), lt(events.createdAt, new Date(now - 365 * DAY))))
      .returning({ id: events.id }),
  );
  await step("webhookLogs", () => db.delete(webhookLogs).where(lt(webhookLogs.createdAt, new Date(now - 90 * DAY))).returning({ id: webhookLogs.id }));

  // Account deletion requests (privacy policy: processed within 30 days). Customers only — admins are never auto-removed.
  // The row is anonymised rather than deleted so purchase/audit history keeps referential integrity without personal data.
  await step("deletionRequests", async () => {
    const due = await db
      .select({ id: users.id })
      .from(users)
      .where(and(eq(users.role, "customer"), isNotNull(users.deletionRequestedAt), lt(users.deletionRequestedAt, new Date(now - 30 * DAY))));
    for (const u of due) {
      const tombstone = `deleted+${u.id}@invalid.local`;
      await db
        .update(users)
        .set({
          name: "Deleted user",
          email: tombstone,
          emailNormalized: tombstone,
          passwordHash: `deleted$${randomBytes(24).toString("base64url")}`,
          company: null,
          discipline: null,
          deletionRequestedAt: null,
          updatedAt: new Date(now),
        })
        .where(eq(users.id, u.id));
      await db.update(sessions).set({ revokedAt: new Date(now) }).where(eq(sessions.userId, u.id));
      await db.delete(authTokens).where(eq(authTokens.userId, u.id));
      await db.update(purchases).set({ email: null, emailNormalized: null }).where(eq(purchases.userId, u.id));
      await db.update(visitors).set({ userId: null }).where(eq(visitors.userId, u.id));
      await audit({ actorId: null, actorEmail: "cron", action: "account.deleted", target: u.id });
    }
    return due;
  });

  return NextResponse.json({ ok: errors.length === 0, counts, errors, time: new Date(now).toISOString() }, { status: errors.length ? 207 : 200, headers: { "cache-control": "no-store" } });
}
