import "server-only";
import { headers } from "next/headers";
import { and, eq, sql } from "drizzle-orm";
import { db } from "@/db";
import { rateLimits } from "@/db/schema";

/**
 * Fixed-window rate limiter backed by Postgres (atomic upsert, one round trip).
 * Works across all serverless instances/regions without Redis.
 */
export async function rateLimit(
  key: string,
  limit: number,
  windowMs = 60_000,
  opts: { failClosed?: boolean } = {},
): Promise<{ allowed: boolean; count: number; resetAt: Date }> {
  const windowStart = new Date(Math.floor(Date.now() / windowMs) * windowMs);
  try {
    const [row] = await db
      .insert(rateLimits)
      .values({ key, windowStart, count: 1 })
      .onConflictDoUpdate({
        target: [rateLimits.key, rateLimits.windowStart],
        set: { count: sql`${rateLimits.count} + 1` },
      })
      .returning({ count: rateLimits.count });
    return { allowed: row.count <= limit, count: row.count, resetAt: new Date(windowStart.getTime() + windowMs) };
  } catch (e) {
    console.error("[rate-limit] failed", key.split(":")[0], e instanceof Error ? e.message : e);
    // credential endpoints fail closed; everything else never blocks on limiter failure
    return { allowed: !opts.failClosed, count: 0, resetAt: new Date(windowStart.getTime() + windowMs) };
  }
}

/** Read-only check of a window (no increment). Use with `rateLimit()` to count only failures. */
export async function overLimit(key: string, limit: number, windowMs: number, opts: { failClosed?: boolean } = {}): Promise<boolean> {
  const windowStart = new Date(Math.floor(Date.now() / windowMs) * windowMs);
  try {
    const rows = await db
      .select({ count: rateLimits.count })
      .from(rateLimits)
      .where(and(eq(rateLimits.key, key), eq(rateLimits.windowStart, windowStart)))
      .limit(1);
    return (rows[0]?.count ?? 0) >= limit;
  } catch {
    return !!opts.failClosed;
  }
}

export async function clientIp(): Promise<string> {
  const h = await headers();
  return h.get("x-forwarded-for")?.split(",")[0]?.trim() || h.get("x-real-ip") || "unknown";
}

/** Same-origin check for browser-initiated writes (defence in depth on top of SameSite cookies). */
export async function assertSameOrigin(): Promise<boolean> {
  const h = await headers();
  const origin = h.get("origin");
  const host = h.get("x-forwarded-host") || h.get("host");
  if (!origin || !host) return true; // non-browser or same-site navigation
  try {
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}
