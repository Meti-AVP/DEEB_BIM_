import { NextResponse } from "next/server";
import { z } from "zod";
import { AuthError, requireAdmin } from "@/lib/auth/session";
import { assertSameOrigin } from "@/lib/security";
import { audit } from "@/lib/audit";
import { createTestOrder } from "@/lib/data/admin";

export const runtime = "nodejs";

const bodySchema = z.object({ addin_slug: z.string().trim().min(1).max(120) });

/** POST { addin_slug } → creates an is_test order for the signed-in admin (excluded from metrics). */
export async function POST(req: Request) {
  let admin;
  try {
    if (!(await assertSameOrigin())) throw new AuthError("forbidden");
    admin = await requireAdmin();
  } catch (e) {
    const code = e instanceof AuthError ? e.code : "forbidden";
    return NextResponse.json({ error: code }, { status: code === "unauthenticated" ? 401 : 403 });
  }
  const parsed = bodySchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "invalid_body" }, { status: 400 });
  try {
    const res = await createTestOrder({ addinSlug: parsed.data.addin_slug, adminEmail: admin.email, adminId: admin.id });
    await audit({ actorId: admin.id, actorEmail: admin.email, action: "integration.test_order", target: res.purchase.id, meta: { addinSlug: parsed.data.addin_slug, created: res.created, match: res.matchStatus, via: "api" } });
    return NextResponse.json({ ok: true, created: res.created, order_id: res.purchase.externalOrderId, match_status: res.matchStatus, warnings: res.warnings });
  } catch (e) {
    console.error("[test-order]", e);
    return NextResponse.json({ error: "failed" }, { status: 500 });
  }
}
