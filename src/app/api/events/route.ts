import { NextResponse } from "next/server";
import { and, eq, sql } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { addins, visitors } from "@/db/schema";
import { getCurrentUser, getCurrentVisitor } from "@/lib/auth/session";
import { recordEvent } from "@/lib/audit";
import { assertSameOrigin, clientIp, rateLimit } from "@/lib/security";

const schema = z.object({
  type: z.enum(["page_view", "addin_view"]),
  path: z.string().max(500).optional(),
  addinSlug: z.string().max(120).optional(),
  referrer: z.string().max(1000).nullable().optional(),
  utm: z.object({ source: z.string().max(100).optional(), medium: z.string().max(100).optional(), campaign: z.string().max(100).optional() }).optional(),
});

/** Optional analytics only (page_view / addin_view). Requires consent === "all" (FR-052). */
export async function POST(req: Request) {
  if (!(await assertSameOrigin())) return NextResponse.json({ ok: false }, { status: 403 });
  const visitor = await getCurrentVisitor();
  if (!visitor) return NextResponse.json({ ok: true, skipped: "no_visitor" });
  const cookieConsent = req.headers.get("cookie")?.match(/(?:^|; )deeb_consent=(all|essential)/)?.[1];
  // the cookie is the current explicit choice; the DB flag is informational only (it may be stale after the cookie expires)
  if (cookieConsent !== "all") return NextResponse.json({ ok: true, skipped: "no_consent" });

  const rl = await rateLimit(`events:${await clientIp()}`, 240, 60_000);
  if (!rl.allowed) return NextResponse.json({ ok: false }, { status: 429 });

  let json: unknown;
  try {
    json = await req.json();
  } catch {
    return NextResponse.json({ ok: false }, { status: 400 });
  }
  const parsed = schema.safeParse(json);
  if (!parsed.success) return NextResponse.json({ ok: false }, { status: 400 });
  const { type, path, addinSlug, referrer, utm } = parsed.data;

  const user = await getCurrentUser();
  let addinId: string | null = null;
  if (type === "addin_view" && addinSlug) {
    const rows = await db.select({ id: addins.id }).from(addins).where(and(eq(addins.slug, addinSlug), eq(addins.status, "published"))).limit(1);
    addinId = rows[0]?.id ?? null;
    if (addinId) await db.update(addins).set({ viewCount: sql`${addins.viewCount} + 1` }).where(eq(addins.id, addinId));
  }
  const cleanUtm = utm && Object.values(utm).some(Boolean) ? utm : null;
  await Promise.all([
    recordEvent({ type, visitorId: visitor.id, userId: user?.id, addinId, path, referrer: referrer ?? null, utm: cleanUtm }),
    db
      .update(visitors)
      .set({ lastSeenAt: new Date(), ...(cleanUtm ? { lastUtm: cleanUtm } : {}), ...(!visitor.firstUtm && cleanUtm ? { firstUtm: cleanUtm } : {}), ...(user && !visitor.userId ? { userId: user.id } : {}) })
      .where(eq(visitors.id, visitor.id)),
  ]);
  return NextResponse.json({ ok: true });
}
