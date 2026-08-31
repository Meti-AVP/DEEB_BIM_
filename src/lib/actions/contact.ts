"use server";
import { db } from "@/db";
import { messages } from "@/db/schema";
import { recordEvent } from "@/lib/audit";
import { getCurrentUser, getCurrentVisitor } from "@/lib/auth/session";
import { contactNotification, sendEmail } from "@/lib/email";
import { clientIp, rateLimit } from "@/lib/security";
import { normalizeEmail, siteUrl } from "@/lib/utils";
import { contactSchema, fieldErrors } from "@/lib/validation";

/** Codes are keys under `dict.contact` (resolved on the client). */
export type ContactCode = "nameShort" | "invalidEmail" | "messageShort" | "tooMany" | "error" | "sent";

export type ContactState = {
  ok?: boolean;
  message?: ContactCode;
  fields?: Record<string, ContactCode>;
};

export async function contactAction(_prev: ContactState, formData: FormData): Promise<ContactState> {
  const parsed = contactSchema.safeParse({
    name: formData.get("name"),
    email: formData.get("email"),
    subject: formData.get("subject") ?? "",
    message: formData.get("message"),
    addinSlug: formData.get("addinSlug") ?? "",
    website: formData.get("website") ?? "",
  });
  if (!parsed.success) {
    const errs = fieldErrors(parsed.error);
    // honeypot filled → pretend success, store nothing
    if (errs.website) return { ok: true, message: "sent" };
    const fields: Record<string, ContactCode> = {};
    if (errs.name) fields.name = "nameShort";
    if (errs.email) fields.email = "invalidEmail";
    if (errs.message) fields.message = "messageShort";
    if (errs.subject) fields.subject = "error";
    return { fields };
  }
  const data = parsed.data;
  const rl = await rateLimit(`contact:${await clientIp()}`, 5, 10 * 60_000);
  if (!rl.allowed) return { message: "tooMany" };

  try {
    const [user, visitor] = await Promise.all([getCurrentUser(), getCurrentVisitor()]);
    const [row] = await db
      .insert(messages)
      .values({
        name: data.name,
        email: data.email.trim(),
        subject: data.subject || "",
        body: data.message,
        addinSlug: data.addinSlug || null,
        userId: user?.id ?? null,
        visitorId: visitor?.id ?? null,
      })
      .returning({ id: messages.id });
    await recordEvent({ type: "contact_submitted", userId: user?.id ?? null, visitorId: visitor?.id ?? null, meta: { messageId: row?.id, addinSlug: data.addinSlug || null } });

    const owner = process.env.OWNER_NOTIFY_EMAIL;
    if (owner) {
      const senderEmail = normalizeEmail(data.email);
      const mail = contactNotification({
        name: data.name,
        email: senderEmail,
        subject: data.subject || "",
        message: data.message,
        addinSlug: data.addinSlug || null,
        adminUrl: `${siteUrl()}/en/admin/messages${row?.id ? `?id=${encodeURIComponent(row.id)}` : ""}`,
      });
      // best-effort: the message is already stored; a mail failure must not surface as a form error
      const sent = await sendEmail({ to: owner, subject: mail.subject, html: mail.html, text: mail.text, replyTo: senderEmail, tags: { type: "contact" } });
      if (!sent.ok) console.error("[contact] owner notification not sent:", sent.error ?? sent.provider);
    }
  } catch (e) {
    console.error("[contact] failed", e instanceof Error ? e.message : e);
    return { message: "error" };
  }
  return { ok: true, message: "sent" };
}
