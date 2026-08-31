"use server";
import { revalidatePath } from "next/cache";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { purchases, users } from "@/db/schema";
import { audit } from "@/lib/audit";
import { orderSchema, type OrderPayload } from "@/lib/webhooks";
import { upsertOrder } from "@/lib/data/purchases";
import { normalizeEmail } from "@/lib/utils";
import { emailSchema } from "@/lib/validation";
import { fail, guard, isAuthError, str, succeed, type ActionState } from "./shared";

export async function linkPurchaseToUser(_prev: ActionState, fd: FormData): Promise<ActionState> {
  let admin;
  try {
    admin = await guard();
  } catch (e) {
    return fail(isAuthError(e) ? "forbidden" : "error");
  }
  const id = str(fd, "id");
  const email = emailSchema.safeParse(str(fd, "email"));
  if (!email.success) return fail("validation", { email: "invalid" });
  const purchase = (await db.select({ id: purchases.id, userId: purchases.userId }).from(purchases).where(eq(purchases.id, id)).limit(1))[0];
  if (!purchase) return fail("notFound");
  const user = (await db.select({ id: users.id }).from(users).where(eq(users.emailNormalized, normalizeEmail(email.data))).limit(1))[0];
  if (!user) return fail("userNotFound", { email: "notFound" });
  if (purchase.userId === user.id) return fail("alreadyLinked", { email: "linked" });
  await db.update(purchases).set({ userId: user.id, matchStatus: "manual", updatedAt: new Date() }).where(eq(purchases.id, id));
  await audit({ actorId: admin.id, actorEmail: admin.email, action: "purchase.link", target: id, meta: { userId: user.id } });
  revalidatePath("/[locale]/admin/purchases", "layout");
  return succeed("linked");
}

export type ImportRowResult = { index: number; ok: boolean; orderId: string | null; error?: string; result?: "created" | "updated" | "failed"; match?: string };
export type ImportData = {
  phase: "validated" | "imported";
  total: number;
  valid: number;
  rows: ImportRowResult[];
  created?: number;
  updated?: number;
  errors?: number;
};

const MAX_ROWS = 500;

function parseRows(text: string): { rows: unknown[] } | { code: string } {
  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch {
    return { code: "invalidJson" };
  }
  if (!Array.isArray(json)) return { code: "notArray" };
  if (json.length === 0) return { code: "emptyArray" };
  if (json.length > MAX_ROWS) return { code: "tooMany" };
  return { rows: json };
}

function validateAll(rowsIn: unknown[]): { results: ImportRowResult[]; valid: { index: number; order: OrderPayload }[] } {
  const results: ImportRowResult[] = [];
  const valid: { index: number; order: OrderPayload }[] = [];
  rowsIn.forEach((r, index) => {
    const parsed = orderSchema.safeParse(r);
    const orderId = r && typeof r === "object" && "order_id" in r ? String((r as { order_id: unknown }).order_id ?? "") : null;
    if (parsed.success) {
      results.push({ index, ok: true, orderId: parsed.data.order_id });
      valid.push({ index, order: parsed.data });
    } else {
      const issue = parsed.error.issues[0];
      results.push({ index, ok: false, orderId, error: issue ? `${issue.path.join(".") || "row"}: ${issue.message}` : "invalid" });
    }
  });
  return { results, valid };
}

/** Validate only — never writes. */
export async function validateImport(_prev: ActionState<ImportData>, fd: FormData): Promise<ActionState<ImportData>> {
  try {
    await guard();
  } catch (e) {
    return fail(isAuthError(e) ? "forbidden" : "error");
  }
  const parsed = parseRows(str(fd, "json"));
  if ("code" in parsed) return fail(parsed.code, { json: parsed.code });
  const { results, valid } = validateAll(parsed.rows);
  return succeed("validated", { phase: "validated", total: results.length, valid: valid.length, rows: results });
}

/** Imports the valid rows through the idempotent upsert. */
export async function runImport(_prev: ActionState<ImportData>, fd: FormData): Promise<ActionState<ImportData>> {
  let admin;
  try {
    admin = await guard();
  } catch (e) {
    return fail(isAuthError(e) ? "forbidden" : "error");
  }
  const parsed = parseRows(str(fd, "json"));
  if ("code" in parsed) return fail(parsed.code, { json: parsed.code });
  const { results, valid } = validateAll(parsed.rows);
  let created = 0;
  let updated = 0;
  let errors = 0;
  for (const v of valid) {
    const r = results[v.index];
    try {
      const res = await upsertOrder(v.order, { source: "import" });
      if (res.created) created++;
      else updated++;
      r.result = res.created ? "created" : "updated";
      r.match = res.matchStatus;
    } catch (e) {
      errors++;
      r.ok = false;
      r.result = "failed";
      r.error = e instanceof Error ? e.message.slice(0, 200) : "failed";
    }
  }
  await audit({ actorId: admin.id, actorEmail: admin.email, action: "purchase.import", meta: { total: results.length, valid: valid.length, created, updated, errors } });
  revalidatePath("/[locale]/admin/purchases", "layout");
  revalidatePath("/[locale]/admin", "page");
  return succeed("imported", { phase: "imported", total: results.length, valid: valid.length, rows: results, created, updated, errors });
}
