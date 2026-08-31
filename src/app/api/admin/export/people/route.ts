import { NextResponse } from "next/server";
import { AuthError, requireAdmin } from "@/lib/auth/session";
import { audit } from "@/lib/audit";
import { exportPeople, isPeopleSegment, toCsv } from "@/lib/data/admin";
import { isRangeKey, rangeFromKey } from "@/lib/data/analytics";

export const runtime = "nodejs";

export async function GET(req: Request) {
  let admin;
  try {
    admin = await requireAdmin();
  } catch (e) {
    const code = e instanceof AuthError ? e.code : "forbidden";
    return NextResponse.json({ error: code }, { status: code === "unauthenticated" ? 401 : 403 });
  }
  const url = new URL(req.url);
  const segmentRaw = url.searchParams.get("segment");
  const segment = isPeopleSegment(segmentRaw) ? segmentRaw : "all";
  const rangeRaw = url.searchParams.get("range");
  const range = isRangeKey(rangeRaw) ? rangeFromKey(rangeRaw) : null;
  const q = (url.searchParams.get("q") || "").slice(0, 200);

  const people = await exportPeople({ segment, range, q });
  const csv = toCsv(
    ["visitor_key", "user_id", "name", "email", "consent", "first_seen_at", "last_seen_at", "registered_at", "views", "clicks", "confirmed"],
    people.map((p) => [
      p.key,
      p.userId,
      p.name,
      p.email,
      p.consent,
      p.firstSeenAt.toISOString(),
      p.lastSeenAt.toISOString(),
      p.registeredAt?.toISOString() ?? null,
      p.views,
      p.clicks,
      p.confirmed,
    ]),
  );
  await audit({ actorId: admin.id, actorEmail: admin.email, action: "export", target: "people", meta: { segment, range: rangeRaw, q: q || null, rows: people.length } });
  const stamp = new Date().toISOString().slice(0, 10);
  return new NextResponse(csv, {
    headers: {
      "content-type": "text/csv; charset=utf-8",
      "content-disposition": `attachment; filename="deebbim-people-${segment}-${stamp}.csv"`,
      "cache-control": "no-store",
    },
  });
}
