"use server";
import { revalidatePath } from "next/cache";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { messages, type MessageStatus } from "@/db/schema";
import { audit } from "@/lib/audit";
import { fail, guard, isAuthError, str, succeed, type ActionState } from "./shared";

const allowed: MessageStatus[] = ["new", "read", "archived"];

export async function setMessageStatus(_prev: ActionState, fd: FormData): Promise<ActionState> {
  let admin;
  try {
    admin = await guard();
  } catch (e) {
    return fail(isAuthError(e) ? "forbidden" : "error");
  }
  const id = str(fd, "id");
  const status = str(fd, "status") as MessageStatus;
  if (!id || !allowed.includes(status)) return fail("validation");
  const existing = (await db.select({ id: messages.id, readAt: messages.readAt }).from(messages).where(eq(messages.id, id)).limit(1))[0];
  if (!existing) return fail("notFound");
  await db
    .update(messages)
    .set({ status, readAt: status === "new" ? existing.readAt : existing.readAt ?? new Date() })
    .where(eq(messages.id, id));
  await audit({ actorId: admin.id, actorEmail: admin.email, action: "message.status", target: id, meta: { status } });
  revalidatePath("/[locale]/admin", "layout");
  return succeed("messageUpdated");
}
