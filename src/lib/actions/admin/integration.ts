"use server";
import { revalidatePath } from "next/cache";
import { audit } from "@/lib/audit";
import { createTestOrder } from "@/lib/data/admin";
import { fail, guard, isAuthError, str, succeed, type ActionState } from "./shared";

export type TestOrderData = { created: boolean; matchStatus: string; orderId: string; warnings: string[] };

export async function sendTestOrder(_prev: ActionState<TestOrderData>, fd: FormData): Promise<ActionState<TestOrderData>> {
  let admin;
  try {
    admin = await guard();
  } catch (e) {
    return fail(isAuthError(e) ? "forbidden" : "error");
  }
  const addinSlug = str(fd, "addinSlug").trim();
  if (!addinSlug || addinSlug.length > 120) return fail("validation", { addinSlug: "required" });
  try {
    const res = await createTestOrder({ addinSlug, adminEmail: admin.email, adminId: admin.id });
    await audit({ actorId: admin.id, actorEmail: admin.email, action: "integration.test_order", target: res.purchase.id, meta: { addinSlug, created: res.created, match: res.matchStatus } });
    revalidatePath("/[locale]/admin", "layout");
    return succeed(res.created ? "testCreated" : "testUpdated", {
      created: res.created,
      matchStatus: res.matchStatus,
      orderId: res.purchase.externalOrderId,
      warnings: res.warnings,
    });
  } catch {
    return fail("error");
  }
}
