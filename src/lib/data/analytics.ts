import "server-only";
import { and, desc, eq, gte, inArray, isNull, sql } from "drizzle-orm";
import { db } from "@/db";
import { addins, events, purchases, users, webhookLogs } from "@/db/schema";
import { getSiteSettings } from "@/lib/settings";
import { pct } from "@/lib/utils";

/* ───────────────────────── ranges ───────────────────────── */
export type RangeKey = "today" | "7d" | "30d" | "90d" | "all";
export const RANGE_KEYS: RangeKey[] = ["today", "7d", "30d", "90d", "all"];
export type Granularity = "hour" | "day" | "week" | "month";

export type DateRange = {
  key: RangeKey;
  /** inclusive lower bound (epoch for "all") */
  from: Date;
  /** exclusive upper bound */
  to: Date;
  all: boolean;
};

const DAY = 24 * 60 * 60 * 1000;

export function isRangeKey(v: string | undefined | null): v is RangeKey {
  return !!v && (RANGE_KEYS as string[]).includes(v);
}

export function rangeFromKey(key: RangeKey, now = new Date()): DateRange {
  const to = new Date(now.getTime() + 60 * 1000); // small lead so "now" rows are included
  if (key === "all") return { key, from: new Date(0), to, all: true };
  if (key === "today") {
    const from = new Date(now);
    from.setHours(0, 0, 0, 0);
    return { key, from, to, all: false };
  }
  const days = key === "7d" ? 7 : key === "30d" ? 30 : 90;
  return { key, from: new Date(now.getTime() - days * DAY), to, all: false };
}

/** Previous period of the same length (null for "all"). */
export function previousRange(range: DateRange): DateRange | null {
  if (range.all) return null;
  const len = range.to.getTime() - range.from.getTime();
  return { key: range.key, from: new Date(range.from.getTime() - len), to: range.from, all: false };
}

export function granularityFor(range: DateRange): Granularity {
  if (range.key === "today") return "hour";
  if (range.key === "7d" || range.key === "30d") return "day";
  if (range.key === "90d") return "week";
  return "month";
}

/* ───────────────────────── raw sql helper ───────────────────────── */
async function rows<T>(query: ReturnType<typeof sql>): Promise<T[]> {
  const res = await db.execute(query);
  return (res as unknown as { rows: T[] }).rows ?? [];
}
const num = (v: unknown) => (v === null || v === undefined ? 0 : Number(v)) || 0;

/* ───────────────────────── funnel ───────────────────────── */
export type Funnel = {
  visitors: number;
  registered: number;
  clickers: number;
  buyers: number;
  clickedNotConfirmed: number;
  revenue: { currency: string; amount: number }[];
  revenueTotal: number;
  revenueCurrency: string;
  rates: { visitorToRegistered: number; registeredToClick: number; clickToBuyer: number; visitorToBuyer: number };
  attributionWindowDays: number;
};

export async function funnel(range: DateRange): Promise<Funnel> {
  const settings = await getSiteSettings();
  const windowDays = settings.commerce.attributionWindowDays || 30;
  const { from, to } = range;

  const [visitorsRow, registeredRow, clickersRow, buyersRow, revenueRows] = await Promise.all([
    rows<{ n: string }>(sql`
      select count(*) as n from (
        select coalesce(e.user_id::text, v.user_id::text, e.visitor_id::text) as k
        from events e left join visitors v on v.id = e.visitor_id
        where e.created_at >= ${from} and e.created_at < ${to} and (e.user_id is not null or e.visitor_id is not null)
        union
        select coalesce(v.user_id::text, v.id::text) from visitors v
        where v.first_seen_at >= ${from} and v.first_seen_at < ${to}
      ) s`),
    rows<{ n: string }>(sql`select count(*) as n from users where created_at >= ${from} and created_at < ${to}`),
    rows<{ n: string; converted: string }>(sql`
      with c as (
        select coalesce(c.user_id::text, v.user_id::text, c.visitor_id::text, c.id) as k,
          exists (
            select 1 from purchases p
            where p.status = 'active' and p.is_test = false
              and (p.click_id = c.id or (c.user_id is not null and p.user_id = c.user_id))
              and p.purchased_at >= c.created_at
              and p.purchased_at < c.created_at + (${windowDays}::int * interval '1 day')
          ) as converted
        from purchase_clicks c left join visitors v on v.id = c.visitor_id
        where c.created_at >= ${from} and c.created_at < ${to}
      )
      select count(distinct k) as n, count(distinct k) filter (where converted) as converted from c`),
    rows<{ n: string }>(sql`
      select count(distinct coalesce(user_id::text, email_normalized, id::text)) as n from purchases
      where status = 'active' and is_test = false and purchased_at >= ${from} and purchased_at < ${to}`),
    rows<{ currency: string | null; amount: string }>(sql`
      select coalesce(currency, 'USD') as currency, coalesce(sum(amount), 0) as amount from purchases
      where status = 'active' and is_test = false and purchased_at >= ${from} and purchased_at < ${to}
      group by 1 order by 2 desc`),
  ]);

  const visitors = num(visitorsRow[0]?.n);
  const registered = num(registeredRow[0]?.n);
  const clickers = num(clickersRow[0]?.n);
  const converted = num(clickersRow[0]?.converted);
  const buyers = num(buyersRow[0]?.n);
  const revenue = revenueRows.map((r) => ({ currency: r.currency || "USD", amount: num(r.amount) })).filter((r) => r.amount > 0);
  const primary = revenue[0];

  return {
    visitors,
    registered,
    clickers,
    buyers,
    clickedNotConfirmed: Math.max(0, clickers - converted),
    revenue,
    revenueTotal: primary?.amount ?? 0,
    revenueCurrency: primary?.currency ?? "USD",
    rates: {
      visitorToRegistered: pct(registered, visitors),
      registeredToClick: pct(clickers, registered),
      clickToBuyer: pct(buyers, clickers),
      visitorToBuyer: pct(buyers, visitors),
    },
    attributionWindowDays: windowDays,
  };
}

/* ───────────────────────── timeseries ───────────────────────── */
export type SeriesPoint = { t: string; visitors: number; views: number; clicks: number; confirmed: number };

function bucketStart(d: Date, g: Granularity): Date {
  const x = new Date(d);
  if (g === "hour") {
    x.setMinutes(0, 0, 0);
    return x;
  }
  x.setHours(0, 0, 0, 0);
  if (g === "week") {
    const day = (x.getDay() + 6) % 7; // Monday start
    x.setDate(x.getDate() - day);
  } else if (g === "month") {
    x.setDate(1);
  }
  return x;
}
function nextBucket(d: Date, g: Granularity): Date {
  const x = new Date(d);
  if (g === "hour") x.setHours(x.getHours() + 1);
  else if (g === "day") x.setDate(x.getDate() + 1);
  else if (g === "week") x.setDate(x.getDate() + 7);
  else x.setMonth(x.getMonth() + 1);
  return x;
}

export async function timeseries(range: DateRange, granularity: Granularity = granularityFor(range)): Promise<SeriesPoint[]> {
  let from = range.from;
  if (range.all) {
    const first = await rows<{ t: string | null }>(sql`
      select least(
        (select min(created_at) from events),
        (select min(created_at) from purchase_clicks),
        (select min(purchased_at) from purchases),
        (select min(first_seen_at) from visitors)
      ) as t`);
    const t = first[0]?.t ? new Date(first[0].t) : null;
    from = t && Number.isFinite(t.getTime()) ? t : new Date(range.to.getTime() - 30 * DAY);
    // keep the chart readable
    const minFrom = new Date(range.to.getTime() - 24 * 31 * DAY);
    if (from < minFrom) from = minFrom;
  }
  const to = range.to;
  const trunc = granularity;

  const [ev, cl, pu] = await Promise.all([
    rows<{ b: string; visitors: string; views: string }>(sql`
      select date_trunc(${trunc}, e.created_at) as b,
        count(distinct coalesce(e.user_id::text, v.user_id::text, e.visitor_id::text)) as visitors,
        count(*) filter (where e.type = 'addin_view') as views
      from events e left join visitors v on v.id = e.visitor_id
      where e.created_at >= ${from} and e.created_at < ${to} and (e.user_id is not null or e.visitor_id is not null)
      group by 1`),
    rows<{ b: string; n: string }>(sql`
      select date_trunc(${trunc}, created_at) as b, count(*) as n from purchase_clicks
      where created_at >= ${from} and created_at < ${to} group by 1`),
    rows<{ b: string; n: string }>(sql`
      select date_trunc(${trunc}, purchased_at) as b, count(*) as n from purchases
      where status = 'active' and is_test = false and purchased_at >= ${from} and purchased_at < ${to} group by 1`),
  ]);

  const key = (d: Date) => bucketStart(d, granularity).getTime();
  const map = new Map<number, SeriesPoint>();
  let cursor = bucketStart(from, granularity);
  let guard = 0;
  while (cursor < to && guard++ < 800) {
    map.set(cursor.getTime(), { t: cursor.toISOString(), visitors: 0, views: 0, clicks: 0, confirmed: 0 });
    cursor = nextBucket(cursor, granularity);
  }
  for (const r of ev) {
    const p = map.get(key(new Date(r.b)));
    if (p) {
      p.visitors += num(r.visitors);
      p.views += num(r.views);
    }
  }
  for (const r of cl) {
    const p = map.get(key(new Date(r.b)));
    if (p) p.clicks += num(r.n);
  }
  for (const r of pu) {
    const p = map.get(key(new Date(r.b)));
    if (p) p.confirmed += num(r.n);
  }
  return Array.from(map.values());
}

/* ───────────────────────── top products ───────────────────────── */
export type TopProduct = {
  id: string;
  slug: string;
  nameEn: string;
  nameAr: string;
  status: "draft" | "published";
  views: number;
  viewers: number;
  clicks: number;
  ctr: number;
  orders: number;
  revenue: number;
  currency: string;
};

export async function topProducts(range: DateRange, limit = 8): Promise<TopProduct[]> {
  const { from, to } = range;
  const [list, views, clicks, orders] = await Promise.all([
    db.select({ id: addins.id, slug: addins.slug, nameEn: addins.nameEn, nameAr: addins.nameAr, status: addins.status }).from(addins),
    rows<{ addin_id: string; views: string; viewers: string }>(sql`
      select e.addin_id, count(*) as views, count(distinct coalesce(e.user_id::text, v.user_id::text, e.visitor_id::text)) as viewers
      from events e left join visitors v on v.id = e.visitor_id
      where e.type = 'addin_view' and e.addin_id is not null and e.created_at >= ${from} and e.created_at < ${to}
      group by e.addin_id`),
    rows<{ addin_id: string; n: string }>(sql`
      select addin_id, count(*) as n from purchase_clicks where created_at >= ${from} and created_at < ${to} group by addin_id`),
    rows<{ addin_id: string; n: string; revenue: string; currency: string | null }>(sql`
      select addin_id, count(*) as n, coalesce(sum(amount), 0) as revenue, max(currency) as currency from purchases
      where status = 'active' and is_test = false and addin_id is not null and purchased_at >= ${from} and purchased_at < ${to}
      group by addin_id`),
  ]);
  const vm = new Map(views.map((r) => [r.addin_id, r]));
  const cm = new Map(clicks.map((r) => [r.addin_id, r]));
  const om = new Map(orders.map((r) => [r.addin_id, r]));
  return list
    .map<TopProduct>((a) => {
      const v = vm.get(a.id);
      const c = cm.get(a.id);
      const o = om.get(a.id);
      const vw = num(v?.views);
      const ck = num(c?.n);
      return {
        id: a.id,
        slug: a.slug,
        nameEn: a.nameEn,
        nameAr: a.nameAr,
        status: a.status,
        views: vw,
        viewers: num(v?.viewers),
        clicks: ck,
        ctr: pct(ck, vw),
        orders: num(o?.n),
        revenue: num(o?.revenue),
        currency: o?.currency || "USD",
      };
    })
    .filter((p) => p.status === "published" || p.views + p.clicks + p.orders > 0)
    .sort((a, b) => b.orders - a.orders || b.clicks - a.clicks || b.views - a.views)
    .slice(0, limit);
}

/* ───────────────────────── recent activity ───────────────────────── */
export type ActivityType = "signup" | "signin" | "purchase_click" | "purchase_confirmed" | "contact_submitted";
export type ActivityItem = {
  id: string;
  type: ActivityType;
  createdAt: Date;
  email: string | null;
  addinNameEn: string | null;
  addinNameAr: string | null;
  addinSlug: string | null;
  orderId: string | null;
};

export function maskEmail(email: string | null | undefined): string | null {
  if (!email) return null;
  const [local, domain] = email.split("@");
  if (!domain) return email.slice(0, 2) + "***";
  return `${local.slice(0, 2)}***@${domain}`;
}

export async function recentActivity(limit = 12): Promise<ActivityItem[]> {
  const types: ActivityType[] = ["signup", "signin", "purchase_click", "purchase_confirmed", "contact_submitted"];
  const list = await db
    .select({
      id: events.id,
      type: events.type,
      createdAt: events.createdAt,
      email: users.email,
      addinNameEn: addins.nameEn,
      addinNameAr: addins.nameAr,
      addinSlug: addins.slug,
      orderId: events.orderId,
    })
    .from(events)
    .leftJoin(users, eq(users.id, events.userId))
    .leftJoin(addins, eq(addins.id, events.addinId))
    .where(inArray(events.type, types))
    .orderBy(desc(events.createdAt))
    .limit(limit);
  return list.map((r) => ({ ...r, type: r.type as ActivityType, email: maskEmail(r.email) }));
}

/* ───────────────────────── health ───────────────────────── */
export type Health = {
  dbOk: boolean;
  lastAcceptedWebhookAt: Date | null;
  lastRejectedWebhookAt: Date | null;
  lastRejectedReason: string | null;
  webhookFailures30d: number;
  unmatchedOrders: number;
  productsMissingUrl: number;
  backup: "neon";
  secrets: { deebWebhook: boolean; lemonWebhook: boolean; blob: boolean; resend: boolean };
};

export async function health(): Promise<Health> {
  const secrets = {
    deebWebhook: !!process.env.DEEB_WEBHOOK_SECRET,
    lemonWebhook: !!process.env.LEMONSQUEEZY_WEBHOOK_SECRET,
    blob: !!process.env.BLOB_READ_WRITE_TOKEN,
    resend: !!process.env.RESEND_API_KEY,
  };
  try {
    const since30 = new Date(Date.now() - 30 * DAY);
    const [accepted, rejected, failures, unmatched, missing] = await Promise.all([
      db.select({ at: webhookLogs.createdAt }).from(webhookLogs).where(eq(webhookLogs.outcome, "accepted")).orderBy(desc(webhookLogs.createdAt)).limit(1),
      db
        .select({ at: webhookLogs.createdAt, reason: webhookLogs.reason })
        .from(webhookLogs)
        .where(inArray(webhookLogs.outcome, ["rejected", "error"]))
        .orderBy(desc(webhookLogs.createdAt))
        .limit(1),
      db
        .select({ n: sql<number>`count(*)`.mapWith(Number) })
        .from(webhookLogs)
        .where(and(inArray(webhookLogs.outcome, ["rejected", "error"]), gte(webhookLogs.createdAt, since30))),
      db
        .select({ n: sql<number>`count(*)`.mapWith(Number) })
        .from(purchases)
        .where(and(eq(purchases.matchStatus, "unmatched"), eq(purchases.isTest, false))),
      db
        .select({ n: sql<number>`count(*)`.mapWith(Number) })
        .from(addins)
        .where(and(eq(addins.status, "published"), isNull(addins.externalUrl))),
    ]);
    return {
      dbOk: true,
      lastAcceptedWebhookAt: accepted[0]?.at ?? null,
      lastRejectedWebhookAt: rejected[0]?.at ?? null,
      lastRejectedReason: rejected[0]?.reason ?? null,
      webhookFailures30d: failures[0]?.n ?? 0,
      unmatchedOrders: unmatched[0]?.n ?? 0,
      productsMissingUrl: missing[0]?.n ?? 0,
      backup: "neon",
      secrets,
    };
  } catch {
    return {
      dbOk: false,
      lastAcceptedWebhookAt: null,
      lastRejectedWebhookAt: null,
      lastRejectedReason: null,
      webhookFailures30d: 0,
      unmatchedOrders: 0,
      productsMissingUrl: 0,
      backup: "neon",
      secrets,
    };
  }
}

/** Convenience for the overview: KPI values for a range with deltas vs the previous period. */
export type KpiDelta = { value: number; prev: number | null; delta: number | null };
export function delta(value: number, prev: number | null): KpiDelta {
  if (prev === null || prev === 0) return { value, prev, delta: null };
  return { value, prev, delta: Math.round(((value - prev) / prev) * 1000) / 10 };
}

