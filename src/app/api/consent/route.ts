import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { visitors } from "@/db/schema";
import { getCurrentUser, getCurrentVisitor } from "@/lib/auth/session";
import { recordEvent } from "@/lib/audit";
import { assertSameOrigin } from "@/lib/security";

export async function POST(req: Request) {
  if (!(await assertSameOrigin())) return NextResponse.json({ ok: false }, { status: 403 });
  let body: { consent?: string } = {};
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ ok: false, error: "invalid_json" }, { status: 400 });
  }
  const consent = body.consent === "all" ? "all" : body.consent === "essential" ? "essential" : null;
  if (!consent) return NextResponse.json({ ok: false, error: "invalid_consent" }, { status: 400 });

  const [visitor, user] = await Promise.all([getCurrentVisitor(), getCurrentUser()]);
  if (visitor) {
    await db.update(visitors).set({ consent, lastSeenAt: new Date() }).where(eq(visitors.id, visitor.id));
  }
  await recordEvent({ type: "consent_changed", visitorId: visitor?.id, userId: user?.id, meta: { consent } });
  const res = NextResponse.json({ ok: true, consent });
  res.cookies.set("deeb_consent", consent, { path: "/", maxAge: 60 * 60 * 24 * 365, sameSite: "lax" });
  return res;
}
