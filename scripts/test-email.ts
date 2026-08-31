/**
 * End-to-end template + transport check without touching a real mailbox.
 *   npx tsx scripts/test-email.ts
 * Boots a capture-only SMTP server on 127.0.0.1:2525 ($EMAIL_TEST_PORT to override), renders every template through `sendEmail()`
 * (SMTP provider), asserts on the captured RFC822 messages and writes the HTML parts to
 * $EMAIL_TEST_OUT (defaults to ./.email-test). Exits 1 on any failure.
 *
 *   EMAIL_TEST_SERVE_ONLY=1  → keep the capture server running (for manual app testing) and write
 *                              every captured message to the output dir.
 */
import "dotenv/config";
import fs from "node:fs";
import path from "node:path";
import { SMTPServer } from "smtp-server";

process.env.EMAIL_PROVIDER = "smtp";
process.env.SMTP_HOST = "127.0.0.1";
const PORT = Number(process.env.EMAIL_TEST_PORT || 2525);
process.env.SMTP_PORT = String(PORT);
process.env.SMTP_SECURE = "false";
process.env.SMTP_USER = "";
process.env.SMTP_PASS = "";
process.env.EMAIL_FROM = process.env.EMAIL_FROM || "DEEB BIM <no-reply@deepbm.com>";
process.env.NEXT_PUBLIC_SITE_URL = process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000";

const OUT = path.resolve(process.env.EMAIL_TEST_OUT || ".email-test");
const SERVE_ONLY = process.env.EMAIL_TEST_SERVE_ONLY === "1";
fs.mkdirSync(OUT, { recursive: true });

type Captured = { raw: string; subject: string; html: string; text: string; to: string; replyTo: string };

/* ── minimal RFC822 / MIME reader (enough for nodemailer's multipart/alternative output) ── */
function decodeQp(data: string): Buffer {
  return Buffer.from(data.replace(/=\r?\n/g, "").replace(/=([0-9A-F]{2})/gi, (_m, h: string) => String.fromCharCode(parseInt(h, 16))), "latin1");
}
function decodeWord(v: string): string {
  return v.replace(/\?=\s+=\?/g, "?==?").replace(/=\?([^?]+)\?([BbQq])\?([^?]*)\?=/g, (_, _cs: string, enc: string, data: string) => {
    const buf = enc.toUpperCase() === "B" ? Buffer.from(data, "base64") : decodeQp(data.replace(/_/g, " "));
    return buf.toString("utf8");
  });
}
function headersOf(block: string): Record<string, string> {
  const out: Record<string, string> = {};
  for (const line of block.replace(/\r?\n[ \t]+/g, " ").split(/\r?\n/)) {
    const i = line.indexOf(":");
    if (i > 0) out[line.slice(0, i).trim().toLowerCase()] = line.slice(i + 1).trim();
  }
  return out;
}
function decodeBody(body: string, encoding: string): string {
  const e = encoding.toLowerCase();
  if (e === "base64") return Buffer.from(body.replace(/\s+/g, ""), "base64").toString("utf8");
  if (e === "quoted-printable") return decodeQp(body).toString("utf8");
  return body;
}
function parseMessage(raw: string): Captured {
  const sep = raw.includes("\r\n\r\n") ? "\r\n\r\n" : "\n\n";
  const split = raw.indexOf(sep);
  const head = headersOf(raw.slice(0, split));
  const parts: { type: string; content: string }[] = [];
  const walk = (hdrs: Record<string, string>, content: string) => {
    const ct = hdrs["content-type"] ?? "text/plain";
    const b = /boundary="?([^";\s]+)"?/i.exec(ct)?.[1];
    if (b) {
      for (const piece of content.split("--" + b).slice(1)) {
        if (piece.startsWith("--")) break;
        const s2 = piece.indexOf(sep);
        if (s2 < 0) continue;
        walk(headersOf(piece.slice(0, s2)), piece.slice(s2 + sep.length));
      }
    } else parts.push({ type: ct.split(";")[0].trim().toLowerCase(), content: decodeBody(content, hdrs["content-transfer-encoding"] ?? "7bit") });
  };
  walk(head, raw.slice(split + sep.length));
  return {
    raw,
    subject: decodeWord(head.subject ?? ""),
    html: parts.find((p) => p.type === "text/html")?.content ?? "",
    text: parts.find((p) => p.type === "text/plain")?.content ?? "",
    to: decodeWord(head.to ?? ""),
    replyTo: decodeWord(head["reply-to"] ?? ""),
  };
}
const inbox: Captured[] = [];
let seq = 0;

const server = new SMTPServer({
  authOptional: true,
  disabledCommands: ["AUTH", "STARTTLS"],
  logger: false,
  onData(stream, _session, cb) {
    const chunks: Buffer[] = [];
    stream.on("data", (c: Buffer) => chunks.push(c));
    stream.on("end", async () => {
      const raw = Buffer.concat(chunks).toString("utf8");
      const m = parseMessage(raw);
      inbox.push(m);
      if (SERVE_ONLY) {
        const name = `${String(++seq).padStart(3, "0")}-${m.subject.replace(/[^a-z0-9]+/gi, "-").toLowerCase().slice(0, 60)}`;
        fs.writeFileSync(path.join(OUT, `${name}.html`), m.html);
        fs.writeFileSync(path.join(OUT, `${name}.eml`), raw);
        console.log(`[capture] ${m.to} | ${m.subject} → ${name}.html`);
      }
      cb();
    });
  },
});

async function main() {
  await new Promise<void>((resolve, reject) => {
    server.once("error", reject);
    server.listen(PORT, "127.0.0.1", () => resolve());
  });
  console.log(`SMTP capture listening on 127.0.0.1:${PORT}`);

  if (SERVE_ONLY) {
    console.log(`serve-only mode: writing captured messages to ${OUT}`);
    process.on("SIGINT", () => server.close(() => process.exit(0)));
  } else {
    const { sendEmail } = await import("../src/lib/email/provider");
    const { verifyEmail, resetPassword, welcome, contactNotification } = await import("../src/lib/email/templates");

    const base = process.env.NEXT_PUBLIC_SITE_URL!;
    const cases: { name: string; to: string; replyTo?: string; mail: { subject: string; html: string; text: string }; expectLink: string }[] = [];
    for (const locale of ["en", "ar"] as const) {
      cases.push({ name: `verify-${locale}`, to: "customer@example.com", mail: verifyEmail({ locale, name: "Sara Ahmed", link: `${base}/${locale}/verify?token=tok_verify_${locale}` }), expectLink: `/${locale}/verify?token=tok_verify_${locale}` });
      cases.push({ name: `reset-${locale}`, to: "customer@example.com", mail: resetPassword({ locale, name: "Sara Ahmed", link: `${base}/${locale}/reset?token=tok_reset_${locale}`, expiresMinutes: 60 }), expectLink: `/${locale}/reset?token=tok_reset_${locale}` });
      cases.push({ name: `welcome-${locale}`, to: "customer@example.com", mail: welcome({ locale, name: "Sara Ahmed", accountUrl: `${base}/${locale}/account` }), expectLink: `/${locale}/account` });
    }
    cases.push({
      name: "contact-owner",
      to: "owner@example.com",
      replyTo: "sender@example.com",
      mail: contactNotification({ name: "Omar <script>", email: "sender@example.com", subject: "Revit 2025 support?", message: "Does HVAC Calc work with Revit 2025?\nSecond line & <b>bold</b>.", addinSlug: "hvac-calc", adminUrl: `${base}/en/admin/messages?id=42` }),
      expectLink: "/en/admin/messages?id=42",
    });

    let failed = 0;
    for (const c of cases) {
      const before = inbox.length;
      const res = await sendEmail({ to: c.to, subject: c.mail.subject, html: c.mail.html, text: c.mail.text, replyTo: c.replyTo, tags: { type: c.name } });
      const deadline = Date.now() + 5000;
      while (inbox.length === before && Date.now() < deadline) await new Promise((r) => setTimeout(r, 25));
      const got = inbox[inbox.length - 1];
      const problems: string[] = [];
      if (!res.ok || res.provider !== "smtp") problems.push(`sendEmail → ${JSON.stringify(res)}`);
      if (!got || inbox.length === before) problems.push("nothing captured");
      else {
        if (got.subject !== c.mail.subject) problems.push(`subject mismatch: ${got.subject}`);
        if (!got.html.includes(c.expectLink)) problems.push(`html missing link ${c.expectLink}`);
        if (!got.text.includes(c.expectLink)) problems.push(`text missing link ${c.expectLink}`);
        if (!got.html.includes(`${base}/brand/email-header.png`) || !got.html.includes('alt="DEEB BIM"')) problems.push("brand header missing");
        if (!got.html.includes("#ff5a2a")) problems.push("brand button colour missing");
        if (!got.html.includes("#12151d")) problems.push("card colour missing");
        if (c.name.endsWith("-ar") && !got.html.includes('dir="rtl"')) problems.push("rtl missing");
        if (c.name === "contact-owner") {
          if (got.html.includes("<script>")) problems.push("unescaped html");
          if (!/sender@example\.com/.test(got.replyTo)) problems.push(`reply-to missing (${got.replyTo})`);
        }
        fs.writeFileSync(path.join(OUT, `${c.name}.html`), got.html);
        fs.writeFileSync(path.join(OUT, `${c.name}.txt`), got.text);
      }
      if (problems.length) failed++;
      console.log(`${problems.length ? "FAIL" : "PASS"}  ${c.name.padEnd(14)} ${c.mail.subject}${problems.length ? "\n      - " + problems.join("\n      - ") : ""}`);
    }
    console.log(`\n${cases.length - failed}/${cases.length} passed · HTML written to ${OUT}`);
    server.close();
    process.exit(failed ? 1 : 0);
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
