import "server-only";
import { and, desc, eq, ilike, or, sql, type SQL } from "drizzle-orm";
import { db } from "@/db";
import {
  addins,
  auditLog,
  media,
  messages,
  purchases,
  users,
  type AuditEntry,
  type MatchStatus,
  type MediaItem,
  type Message,
  type MessageStatus,
  type Purchase,
  type PurchaseStatus,
} from "@/db/schema";
import type { DateRange } from "./analytics";
import { getSiteSettings } from "@/lib/settings";
import { upsertOrder, type UpsertResult } from "./purchases";
import type { OrderPayload } from "@/lib/webhooks";

export const PAGE_SIZE = 25;

export type Paged<T> = { rows: T[]; total: number; page: number; pageSize: number; pages: number };

function paged<T>(rowsOut: T[], total: number, page: number, pageSize = PAGE_SIZE): Paged<T> {
  return { rows: rowsOut, total, page, pageSize, pages: Math.max(1, Math.ceil(total / pageSize)) };
}
export function clampPage(v: string | undefined | null): number {
  const n = Number.parseInt(v || "1", 10);
  return Number.isFinite(n) && n > 0 ? Math.min(n, 100000) : 1;
}

async function rawRows<T>(query: SQL): Promise<T[]> {
  const res = await db.execute(query);
  return (res as unknown as { rows: T[] }).rows ?? [];
}
const num = (v: unknown) => (v === null || v === undefined ? 0 : Number(v)) || 0;

/* ───────────────────────── people ───────────────────────── */
export type PeopleSegment = "all" | "anonymous" | "registered" | "clicked" | "confirmed" | "clicked_not_confirmed";
export const PEOPLE_SEGMENTS: PeopleSegment[] = ["all", "anonymous", "registered", "clicked", "confirmed", "clicked_not_confirmed"];
export function isPeopleSegment(v: string | undefined | null): v is PeopleSegment {
  return !!v && (PEOPLE_SEGMENTS as string[]).includes(v);
}

export type Person = {
  id: string;
  key: string;
  userId: string | null;
  name: string | null;
  email: string | null;
  consent: "essential" | "all" | null;
  firstSeenAt: Date;
  lastSeenAt: Date;
  registeredAt: Date | null;
  views: number;
  clicks: number;
  confirmed: number;
};

type PersonRow = {
  id: string;
  key: string;
  user_id: string | null;
  name: string | null;
  email: string | null;
  consent: "essential" | "all" | null;
  first_seen_at: string;
  last_seen_at: string;
  registered_at: string | null;
  views: string;
  clicks: string;
  confirmed: string;
};

function segmentCondition(segment: PeopleSegment): SQL {
  switch (segment) {
    case "anonymous":
      return sql`p.user_id is null`;
    case "registered":
      return sql`p.user_id is not null`;
    case "clicked":
      return sql`p.clicks > 0`;
    case "confirmed":
      return sql`p.confirmed > 0`;
    case "clicked_not_confirmed":
      return sql`p.clicks > 0 and p.confirmed = 0`;
    default:
      return sql`true`;
  }
}

async function attributionWindowDays(): Promise<number> {
  const settings = await getSiteSettings();
  return settings.commerce.attributionWindowDays || 30;
}

function peopleCte(range: DateRange | null, segment: PeopleSegment, q: string, windowDays: number) {
  const rangeCond = range && !range.all ? sql`v.last_seen_at >= ${range.from} and v.last_seen_at < ${range.to}` : sql`true`;
  const like = `%${q.trim()}%`;
  const qCond = q.trim() ? sql`(p.email ilike ${like} or p.name ilike ${like} or p.key ilike ${like})` : sql`true`;
  // "confirmed" uses the same attribution rule as the dashboard funnel: an active, non-test purchase that
  // followed one of this person's clicks within the attribution window (settings.commerce.attributionWindowDays).
  return sql`
    with p as (
      select distinct on (coalesce(v.user_id::text, v.id::text))
        v.id, v.key, v.user_id, u.name, u.email, v.consent, v.first_seen_at, v.last_seen_at, u.created_at as registered_at,
        (select count(*) from events e where e.type in ('page_view','addin_view') and (e.visitor_id = v.id or (v.user_id is not null and e.user_id = v.user_id))) as views,
        (select count(*) from purchase_clicks c where c.visitor_id = v.id or (v.user_id is not null and c.user_id = v.user_id)) as clicks,
        (select count(*) from purchases pu
          where pu.status = 'active' and pu.is_test = false
            and ((v.user_id is not null and pu.user_id = v.user_id) or pu.visitor_id = v.id)
            and exists (
              select 1 from purchase_clicks c
              where (c.visitor_id = v.id or (v.user_id is not null and c.user_id = v.user_id))
                and (pu.click_id = c.id or (v.user_id is not null and pu.user_id = v.user_id))
                and pu.purchased_at >= c.created_at
                and pu.purchased_at < c.created_at + (${windowDays}::int * interval '1 day')
            )) as confirmed
      from visitors v left join users u on u.id = v.user_id
      where ${rangeCond}
      order by coalesce(v.user_id::text, v.id::text), v.last_seen_at desc
    )
    select p.* from p where ${segmentCondition(segment)} and ${qCond}
  `;
}

export async function listPeople(opts: { segment: PeopleSegment; range: DateRange | null; q: string; page: number }): Promise<Paged<Person>> {
  const base = peopleCte(opts.range, opts.segment, opts.q, await attributionWindowDays());
  const offset = (opts.page - 1) * PAGE_SIZE;
  const [list, count] = await Promise.all([
    rawRows<PersonRow>(sql`${base} order by p.last_seen_at desc limit ${PAGE_SIZE} offset ${offset}`),
    rawRows<{ n: string }>(sql`select count(*) as n from (${base}) x`),
  ]);
  return paged(
    list.map<Person>((r) => ({
      id: r.id,
      key: r.key,
      userId: r.user_id,
      name: r.name,
      email: r.email,
      consent: r.consent,
      firstSeenAt: new Date(r.first_seen_at),
      lastSeenAt: new Date(r.last_seen_at),
      registeredAt: r.registered_at ? new Date(r.registered_at) : null,
      views: num(r.views),
      clicks: num(r.clicks),
      confirmed: num(r.confirmed),
    })),
    num(count[0]?.n),
    opts.page,
  );
}

/** Streams all people for CSV export (capped for safety). */
export async function exportPeople(opts: { segment: PeopleSegment; range: DateRange | null; q: string }, cap = 20000): Promise<Person[]> {
  const base = peopleCte(opts.range, opts.segment, opts.q, await attributionWindowDays());
  const list = await rawRows<PersonRow>(sql`${base} order by p.last_seen_at desc limit ${cap}`);
  return list.map<Person>((r) => ({
    id: r.id,
    key: r.key,
    userId: r.user_id,
    name: r.name,
    email: r.email,
    consent: r.consent,
    firstSeenAt: new Date(r.first_seen_at),
    lastSeenAt: new Date(r.last_seen_at),
    registeredAt: r.registered_at ? new Date(r.registered_at) : null,
    views: num(r.views),
    clicks: num(r.clicks),
    confirmed: num(r.confirmed),
  }));
}

/* ───────────────────────── purchases ───────────────────────── */
export const PURCHASE_STATUSES: PurchaseStatus[] = ["active", "pending", "refunded", "cancelled", "expired", "revoked"];
export const MATCH_STATUSES: MatchStatus[] = ["click", "email", "manual", "unmatched"];
export function isPurchaseStatus(v: string | undefined | null): v is PurchaseStatus {
  return !!v && (PURCHASE_STATUSES as string[]).includes(v);
}
export function isMatchStatus(v: string | undefined | null): v is MatchStatus {
  return !!v && (MATCH_STATUSES as string[]).includes(v);
}

export type PurchaseRow = Purchase & {
  userName: string | null;
  userEmail: string | null;
  addinNameEn: string | null;
  addinNameAr: string | null;
};

const purchaseSelect = {
  id: purchases.id,
  provider: purchases.provider,
  externalOrderId: purchases.externalOrderId,
  providerEventId: purchases.providerEventId,
  clickId: purchases.clickId,
  userId: purchases.userId,
  visitorId: purchases.visitorId,
  addinId: purchases.addinId,
  addinSlug: purchases.addinSlug,
  email: purchases.email,
  emailNormalized: purchases.emailNormalized,
  amount: purchases.amount,
  currency: purchases.currency,
  status: purchases.status,
  matchStatus: purchases.matchStatus,
  isTest: purchases.isTest,
  purchasedAt: purchases.purchasedAt,
  rawMeta: purchases.rawMeta,
  createdAt: purchases.createdAt,
  updatedAt: purchases.updatedAt,
  userName: users.name,
  userEmail: users.email,
  addinNameEn: addins.nameEn,
  addinNameAr: addins.nameAr,
};

function purchaseConds(opts: { q?: string; status?: PurchaseStatus | null; match?: MatchStatus | null }): SQL | undefined {
  const conds: SQL[] = [];
  if (opts.status) conds.push(eq(purchases.status, opts.status));
  if (opts.match) conds.push(eq(purchases.matchStatus, opts.match));
  if (opts.q && opts.q.trim()) {
    const like = `%${opts.q.trim()}%`;
    conds.push(
      or(
        ilike(purchases.externalOrderId, like),
        ilike(purchases.email, like),
        ilike(purchases.addinSlug, like),
        ilike(purchases.clickId, like),
        ilike(users.email, like),
        ilike(addins.nameEn, like),
      )!,
    );
  }
  return conds.length ? and(...conds) : undefined;
}

export async function listPurchases(opts: { q?: string; status?: PurchaseStatus | null; match?: MatchStatus | null; page: number; pageSize?: number }): Promise<Paged<PurchaseRow>> {
  const pageSize = opts.pageSize ?? PAGE_SIZE;
  const where = purchaseConds(opts);
  const [list, count] = await Promise.all([
    db
      .select(purchaseSelect)
      .from(purchases)
      .leftJoin(users, eq(users.id, purchases.userId))
      .leftJoin(addins, eq(addins.id, purchases.addinId))
      .where(where)
      .orderBy(desc(purchases.purchasedAt))
      .limit(pageSize)
      .offset((opts.page - 1) * pageSize),
    db
      .select({ n: sql<number>`count(*)`.mapWith(Number) })
      .from(purchases)
      .leftJoin(users, eq(users.id, purchases.userId))
      .leftJoin(addins, eq(addins.id, purchases.addinId))
      .where(where),
  ]);
  return paged(list, count[0]?.n ?? 0, opts.page, pageSize);
}

export async function exportPurchases(opts: { q?: string; status?: PurchaseStatus | null; match?: MatchStatus | null }, cap = 20000): Promise<PurchaseRow[]> {
  return db
    .select(purchaseSelect)
    .from(purchases)
    .leftJoin(users, eq(users.id, purchases.userId))
    .leftJoin(addins, eq(addins.id, purchases.addinId))
    .where(purchaseConds(opts))
    .orderBy(desc(purchases.purchasedAt))
    .limit(cap);
}

export async function getPurchase(id: string): Promise<PurchaseRow | null> {
  const list = await db
    .select(purchaseSelect)
    .from(purchases)
    .leftJoin(users, eq(users.id, purchases.userId))
    .leftJoin(addins, eq(addins.id, purchases.addinId))
    .where(eq(purchases.id, id))
    .limit(1);
  return list[0] ?? null;
}

export async function recentPurchases(limit = 8): Promise<PurchaseRow[]> {
  return db
    .select(purchaseSelect)
    .from(purchases)
    .leftJoin(users, eq(users.id, purchases.userId))
    .leftJoin(addins, eq(addins.id, purchases.addinId))
    .orderBy(desc(purchases.purchasedAt))
    .limit(limit);
}

/** Builds and ingests a test order for the given admin (excluded from metrics). */
export async function createTestOrder(opts: { addinSlug: string; adminEmail: string; adminId: string }): Promise<UpsertResult> {
  const latestClick = await rawRows<{ id: string }>(sql`
    select c.id from purchase_clicks c join addins a on a.id = c.addin_id
    where c.user_id = ${opts.adminId} and a.slug = ${opts.addinSlug} order by c.created_at desc limit 1`);
  const order: OrderPayload = {
    order_id: `TEST-${Date.now()}`,
    email: opts.adminEmail,
    addin_slug: opts.addinSlug,
    amount: 0,
    currency: "USD",
    license_status: "active",
    click_id: latestClick[0]?.id ?? null,
    purchased_at: new Date().toISOString(),
    external_platform: "test",
    event_id: `test:${Date.now()}`,
    event_time: new Date().toISOString(),
    customer_ref: null,
    is_test: true,
  };
  return upsertOrder(order, { source: "test", provider: "test" });
}

/* ───────────────────────── messages ───────────────────────── */
export function isMessageStatus(v: string | undefined | null): v is MessageStatus {
  return v === "new" || v === "read" || v === "archived";
}

export async function listMessages(opts: { status: MessageStatus; page: number }): Promise<Paged<Message>> {
  const [list, count] = await Promise.all([
    db
      .select()
      .from(messages)
      .where(eq(messages.status, opts.status))
      .orderBy(desc(messages.createdAt))
      .limit(PAGE_SIZE)
      .offset((opts.page - 1) * PAGE_SIZE),
    db.select({ n: sql<number>`count(*)`.mapWith(Number) }).from(messages).where(eq(messages.status, opts.status)),
  ]);
  return paged(list, count[0]?.n ?? 0, opts.page);
}

export async function messageCounts(): Promise<Record<MessageStatus, number>> {
  const list = await db.select({ status: messages.status, n: sql<number>`count(*)`.mapWith(Number) }).from(messages).groupBy(messages.status);
  const out: Record<MessageStatus, number> = { new: 0, read: 0, archived: 0 };
  for (const r of list) out[r.status] = r.n;
  return out;
}

/* ───────────────────────── audit ───────────────────────── */
export async function listAudit(opts: { page: number }): Promise<Paged<AuditEntry>> {
  const [list, count] = await Promise.all([
    db
      .select()
      .from(auditLog)
      .orderBy(desc(auditLog.createdAt))
      .limit(PAGE_SIZE)
      .offset((opts.page - 1) * PAGE_SIZE),
    db.select({ n: sql<number>`count(*)`.mapWith(Number) }).from(auditLog),
  ]);
  return paged(list, count[0]?.n ?? 0, opts.page);
}

/* ───────────────────────── media ───────────────────────── */
export async function listMedia(limit = 500): Promise<MediaItem[]> {
  return db.select().from(media).orderBy(desc(media.createdAt)).limit(limit);
}

/* ───────────────────────── admins ───────────────────────── */
export async function listAdmins() {
  return db
    .select({ id: users.id, name: users.name, email: users.email, createdAt: users.createdAt, lastLoginAt: users.lastLoginAt })
    .from(users)
    .where(eq(users.role, "admin"))
    .orderBy(users.createdAt);
}

/* ───────────────────────── nav badges ───────────────────────── */
export async function navCounts(): Promise<{ newMessages: number; unmatchedOrders: number }> {
  try {
    const [m, u] = await Promise.all([
      db.select({ n: sql<number>`count(*)`.mapWith(Number) }).from(messages).where(eq(messages.status, "new")),
      db
        .select({ n: sql<number>`count(*)`.mapWith(Number) })
        .from(purchases)
        .where(and(eq(purchases.matchStatus, "unmatched"), eq(purchases.isTest, false))),
    ]);
    return { newMessages: m[0]?.n ?? 0, unmatchedOrders: u[0]?.n ?? 0 };
  } catch {
    return { newMessages: 0, unmatchedOrders: 0 };
  }
}

/* ───────────────────────── csv ───────────────────────── */
export function toCsv(headers: string[], data: (string | number | null | undefined)[][]): string {
  const esc = (v: string | number | null | undefined) => {
    const s = v === null || v === undefined ? "" : String(v);
    // neutralise spreadsheet formula injection and quote when needed
    const safe = /^[=+\-@\t\r]/.test(s) ? `'${s}` : s;
    return /[",\n\r]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
  };
  return "﻿" + [headers, ...data].map((r) => r.map(esc).join(",")).join("\r\n");
}
