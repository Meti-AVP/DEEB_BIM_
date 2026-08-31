"use server";
import { revalidatePath } from "next/cache";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { media } from "@/db/schema";
import { audit } from "@/lib/audit";
import { fail, guard, isAuthError, str, succeed, type ActionState } from "./shared";

export async function deleteMedia(_prev: ActionState, fd: FormData): Promise<ActionState> {
  let admin;
  try {
    admin = await guard();
  } catch (e) {
    return fail(isAuthError(e) ? "forbidden" : "error");
  }
  const id = str(fd, "id");
  const row = (await db.select().from(media).where(eq(media.id, id)).limit(1))[0];
  if (!row) return fail("notFound");
  if (process.env.BLOB_READ_WRITE_TOKEN) {
    try {
      const { del } = await import("@vercel/blob");
      await del(row.url);
    } catch (e) {
      console.error("[media] blob delete failed", e);
    }
  }
  await db.delete(media).where(eq(media.id, id));
  await audit({ actorId: admin.id, actorEmail: admin.email, action: "media.delete", target: id, meta: { pathname: row.pathname } });
  revalidatePath("/[locale]/admin/media", "page");
  return succeed("mediaDeleted");
}
