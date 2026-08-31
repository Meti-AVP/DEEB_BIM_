import { NextResponse } from "next/server";
import { AuthError, requireAdmin } from "@/lib/auth/session";
import { audit } from "@/lib/audit";
import { exportPurchases, isMatchStatus, isPurchaseStatus, toCsv } from "@/lib/data/admin";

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
  const statusRaw = url.searchParams.get("status");
  const matchRaw = url.searchParams.get("match");
  const q = (url.searchParams.get("q") || "").slice(0, 200);
  const status = isPurchaseStatus(statusRaw) ? statusRaw : null;
  const match = isMatchStatus(matchRaw) ? matchRaw : null;

  const list = await exportPurchases({ q, status, match });
  const csv = toCsv(
    ["order_id", "provider", "purchased_at", "product_slug", "product", "customer_email", "account_email", "amount", "currency", "status", "match_status", "click_id", "is_test", "updated_at"],
    list.map((p) => [
      p.externalOrderId,
      p.provider,
      p.purchasedAt.toISOString(),
      p.addinSlug,
      p.addinNameEn,
      p.email,
      p.userEmail,
      p.amount,
      p.currency,
      p.status,
      p.matchStatus,
      p.clickId,
      p.isTest ? "true" : "false",
      p.updatedAt.toISOString(),
    ]),
  );
  await audit({ actorId: admin.id, actorEmail: admin.email, action: "export", target: "purchases", meta: { status, match, q: q || null, rows: list.length } });
  const stamp = new Date().toISOString().slice(0, 10);
  return new NextResponse(csv, {
    headers: {
      "content-type": "text/csv; charset=utf-8",
      "content-disposition": `attachment; filename="deebbim-purchases-${stamp}.csv"`,
      "cache-control": "no-store",
    },
  });
}
