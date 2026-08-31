import {
  boolean,
  index,
  integer,
  jsonb,
  numeric,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";

/* ───────────────────────── shared types ───────────────────────── */
export type UserRole = "customer" | "admin";
export type Consent = "essential" | "all";
export type AuthProvider = "password" | "google";
export type AddinStatus = "draft" | "published";
export type ReleaseStatus = "stable" | "beta" | "coming_soon";
export type PurchaseStatus = "active" | "pending" | "refunded" | "cancelled" | "expired" | "revoked";
export type MatchStatus = "click" | "email" | "manual" | "unmatched";
export type MessageStatus = "new" | "read" | "archived";
export type EventType =
  | "page_view"
  | "addin_view"
  | "signup"
  | "signin"
  | "signin_failed"
  | "signout"
  | "purchase_click"
  | "purchase_confirmed"
  | "purchase_updated"
  | "contact_submitted"
  | "consent_changed"
  | "admin_action";

export type Utm = { source?: string; medium?: string; campaign?: string; term?: string; content?: string };
export type GalleryItem = { url: string; alt?: string };
export type Faq = { q: string; a: string };

const ts = (name: string) => timestamp(name, { withTimezone: true, mode: "date" });

/* ───────────────────────── identity ───────────────────────── */
export const users = pgTable(
  "users",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    name: text("name").notNull(),
    email: text("email").notNull(),
    emailNormalized: text("email_normalized").notNull(),
    passwordHash: text("password_hash").notNull(),
    role: text("role").$type<UserRole>().notNull().default("customer"),
    company: text("company"),
    discipline: text("discipline"),
    emailVerifiedAt: ts("email_verified_at"),
    deletionRequestedAt: ts("deletion_requested_at"),
    lastLoginAt: ts("last_login_at"),
    /** Google OpenID subject (stable per Google account); set when signing in / linking with Google. */
    googleSub: text("google_sub"),
    avatarUrl: text("avatar_url"),
    /** How the account was created: "password" (email form) or "google". */
    authProvider: text("auth_provider").$type<AuthProvider>().notNull().default("password"),
    createdAt: ts("created_at").notNull().defaultNow(),
    updatedAt: ts("updated_at").notNull().defaultNow(),
  },
  (t) => [uniqueIndex("users_email_normalized_idx").on(t.emailNormalized), uniqueIndex("users_google_sub_idx").on(t.googleSub)],
);

export const visitors = pgTable(
  "visitors",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    key: text("key").notNull(),
    userId: uuid("user_id").references(() => users.id, { onDelete: "set null" }),
    consent: text("consent").$type<Consent>(),
    firstSeenAt: ts("first_seen_at").notNull().defaultNow(),
    lastSeenAt: ts("last_seen_at").notNull().defaultNow(),
    firstReferrer: text("first_referrer"),
    firstUtm: jsonb("first_utm").$type<Utm>(),
    lastUtm: jsonb("last_utm").$type<Utm>(),
    uaHash: text("ua_hash"),
    ipHash: text("ip_hash"),
  },
  (t) => [uniqueIndex("visitors_key_idx").on(t.key), index("visitors_user_idx").on(t.userId)],
);

export const sessions = pgTable(
  "sessions",
  {
    id: text("id").primaryKey(), // sha256(token)
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    expiresAt: ts("expires_at").notNull(),
    createdAt: ts("created_at").notNull().defaultNow(),
    lastVerifiedAt: ts("last_verified_at").notNull().defaultNow(),
    revokedAt: ts("revoked_at"),
    ipHash: text("ip_hash"),
    uaHash: text("ua_hash"),
  },
  (t) => [index("sessions_user_idx").on(t.userId)],
);

export const authTokens = pgTable("auth_tokens", {
  id: text("id").primaryKey(), // sha256(token)
  userId: uuid("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  type: text("type").$type<"verify" | "reset">().notNull(),
  expiresAt: ts("expires_at").notNull(),
  usedAt: ts("used_at"),
  createdAt: ts("created_at").notNull().defaultNow(),
});

/* ───────────────────────── catalog ───────────────────────── */
export const categories = pgTable(
  "categories",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    slug: text("slug").notNull(),
    nameEn: text("name_en").notNull(),
    nameAr: text("name_ar").notNull(),
    descriptionEn: text("description_en"),
    descriptionAr: text("description_ar"),
    icon: text("icon").default("cube"),
    sortOrder: integer("sort_order").notNull().default(0),
  },
  (t) => [uniqueIndex("categories_slug_idx").on(t.slug)],
);

export const addins = pgTable(
  "addins",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    slug: text("slug").notNull(),
    status: text("status").$type<AddinStatus>().notNull().default("draft"),
    featured: boolean("featured").notNull().default(false),
    sortOrder: integer("sort_order").notNull().default(0),
    categorySlug: text("category_slug").notNull(),

    nameEn: text("name_en").notNull(),
    nameAr: text("name_ar").notNull().default(""),
    summaryEn: text("summary_en").notNull().default(""),
    summaryAr: text("summary_ar").notNull().default(""),
    descriptionEn: text("description_en").notNull().default(""),
    descriptionAr: text("description_ar").notNull().default(""),
    featuresEn: jsonb("features_en").$type<string[]>().notNull().default([]),
    featuresAr: jsonb("features_ar").$type<string[]>().notNull().default([]),
    workflowEn: jsonb("workflow_en").$type<string[]>().notNull().default([]),
    workflowAr: jsonb("workflow_ar").$type<string[]>().notNull().default([]),
    compatibility: jsonb("compatibility").$type<string[]>().notNull().default([]),
    limitationsEn: text("limitations_en").notNull().default(""),
    limitationsAr: text("limitations_ar").notNull().default(""),
    faqsEn: jsonb("faqs_en").$type<Faq[]>().notNull().default([]),
    faqsAr: jsonb("faqs_ar").$type<Faq[]>().notNull().default([]),

    version: text("version").notNull().default("1.0.0"),
    releaseStatus: text("release_status").$type<ReleaseStatus>().notNull().default("stable"),
    priceLabelEn: text("price_label_en").notNull().default(""),
    priceLabelAr: text("price_label_ar").notNull().default(""),
    externalUrl: text("external_url"),
    lsVariantId: text("ls_variant_id"),

    coverImage: text("cover_image"),
    coverAlt: text("cover_alt"),
    gallery: jsonb("gallery").$type<GalleryItem[]>().notNull().default([]),
    videoUrl: text("video_url"),
    docsUrl: text("docs_url"),

    seoTitleEn: text("seo_title_en"),
    seoTitleAr: text("seo_title_ar"),
    seoDescEn: text("seo_desc_en"),
    seoDescAr: text("seo_desc_ar"),

    viewCount: integer("view_count").notNull().default(0),
    publishedAt: ts("published_at"),
    createdAt: ts("created_at").notNull().defaultNow(),
    updatedAt: ts("updated_at").notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("addins_slug_idx").on(t.slug),
    index("addins_status_idx").on(t.status),
    index("addins_category_idx").on(t.categorySlug),
  ],
);

export const media = pgTable("media", {
  id: uuid("id").primaryKey().defaultRandom(),
  url: text("url").notNull(),
  pathname: text("pathname").notNull(),
  contentType: text("content_type").notNull(),
  size: integer("size").notNull().default(0),
  width: integer("width"),
  height: integer("height"),
  alt: text("alt"),
  createdAt: ts("created_at").notNull().defaultNow(),
});

/* ───────────────────────── analytics & commerce ───────────────────────── */
export const events = pgTable(
  "events",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    type: text("type").$type<EventType>().notNull(),
    visitorId: uuid("visitor_id").references(() => visitors.id, { onDelete: "set null" }),
    userId: uuid("user_id").references(() => users.id, { onDelete: "set null" }),
    addinId: uuid("addin_id").references(() => addins.id, { onDelete: "set null" }),
    clickId: text("click_id"),
    orderId: text("order_id"),
    path: text("path"),
    referrer: text("referrer"),
    utm: jsonb("utm").$type<Utm>(),
    meta: jsonb("meta").$type<Record<string, unknown>>(),
    createdAt: ts("created_at").notNull().defaultNow(),
  },
  (t) => [
    index("events_type_created_idx").on(t.type, t.createdAt),
    index("events_visitor_idx").on(t.visitorId),
    index("events_user_idx").on(t.userId),
    index("events_addin_idx").on(t.addinId),
  ],
);

export const purchaseClicks = pgTable(
  "purchase_clicks",
  {
    id: text("id").primaryKey(), // dbclk_xxx
    addinId: uuid("addin_id")
      .notNull()
      .references(() => addins.id, { onDelete: "cascade" }),
    visitorId: uuid("visitor_id").references(() => visitors.id, { onDelete: "set null" }),
    userId: uuid("user_id").references(() => users.id, { onDelete: "set null" }),
    destination: text("destination").notNull(),
    utm: jsonb("utm").$type<Utm>(),
    referrer: text("referrer"),
    createdAt: ts("created_at").notNull().defaultNow(),
  },
  (t) => [index("clicks_user_idx").on(t.userId), index("clicks_visitor_idx").on(t.visitorId), index("clicks_addin_idx").on(t.addinId)],
);

export const purchases = pgTable(
  "purchases",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    provider: text("provider").notNull(),
    externalOrderId: text("external_order_id").notNull(),
    providerEventId: text("provider_event_id"),
    clickId: text("click_id"),
    userId: uuid("user_id").references(() => users.id, { onDelete: "set null" }),
    visitorId: uuid("visitor_id").references(() => visitors.id, { onDelete: "set null" }),
    addinId: uuid("addin_id").references(() => addins.id, { onDelete: "set null" }),
    addinSlug: text("addin_slug").notNull(),
    email: text("email"),
    emailNormalized: text("email_normalized"),
    amount: numeric("amount", { precision: 12, scale: 2 }),
    currency: text("currency"),
    status: text("status").$type<PurchaseStatus>().notNull().default("active"),
    matchStatus: text("match_status").$type<MatchStatus>().notNull().default("unmatched"),
    isTest: boolean("is_test").notNull().default(false),
    purchasedAt: ts("purchased_at").notNull(),
    rawMeta: jsonb("raw_meta").$type<Record<string, unknown>>(),
    createdAt: ts("created_at").notNull().defaultNow(),
    updatedAt: ts("updated_at").notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("purchases_provider_order_idx").on(t.provider, t.externalOrderId),
    index("purchases_user_idx").on(t.userId),
    index("purchases_email_idx").on(t.emailNormalized),
    index("purchases_match_idx").on(t.matchStatus),
  ],
);

export const webhookLogs = pgTable(
  "webhook_logs",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    provider: text("provider").notNull(),
    outcome: text("outcome").$type<"accepted" | "rejected" | "error" | "duplicate">().notNull(),
    reason: text("reason"),
    eventId: text("event_id"),
    orderId: text("order_id"),
    createdAt: ts("created_at").notNull().defaultNow(),
  },
  (t) => [index("webhook_logs_created_idx").on(t.createdAt)],
);

/* ───────────────────────── content & ops ───────────────────────── */
export const messages = pgTable(
  "messages",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    name: text("name").notNull(),
    email: text("email").notNull(),
    subject: text("subject").notNull().default(""),
    body: text("body").notNull(),
    addinSlug: text("addin_slug"),
    userId: uuid("user_id").references(() => users.id, { onDelete: "set null" }),
    visitorId: uuid("visitor_id").references(() => visitors.id, { onDelete: "set null" }),
    status: text("status").$type<MessageStatus>().notNull().default("new"),
    readAt: ts("read_at"),
    createdAt: ts("created_at").notNull().defaultNow(),
  },
  (t) => [index("messages_status_idx").on(t.status)],
);

export const settings = pgTable("settings", {
  key: text("key").primaryKey(),
  value: jsonb("value").$type<unknown>().notNull(),
  updatedAt: ts("updated_at").notNull().defaultNow(),
});

export const auditLog = pgTable(
  "audit_log",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    actorId: uuid("actor_id"),
    actorEmail: text("actor_email"),
    action: text("action").notNull(),
    target: text("target"),
    outcome: text("outcome").notNull().default("ok"),
    meta: jsonb("meta").$type<Record<string, unknown>>(),
    createdAt: ts("created_at").notNull().defaultNow(),
  },
  (t) => [index("audit_created_idx").on(t.createdAt)],
);

export const rateLimits = pgTable(
  "rate_limits",
  {
    key: text("key").notNull(),
    windowStart: ts("window_start").notNull(),
    count: integer("count").notNull().default(1),
  },
  (t) => [primaryKey({ columns: [t.key, t.windowStart] })],
);

/* ───────────────────────── inferred types ───────────────────────── */
export type User = typeof users.$inferSelect;
export type Visitor = typeof visitors.$inferSelect;
export type Session = typeof sessions.$inferSelect;
export type Category = typeof categories.$inferSelect;
export type Addin = typeof addins.$inferSelect;
export type NewAddin = typeof addins.$inferInsert;
export type Purchase = typeof purchases.$inferSelect;
export type PurchaseClick = typeof purchaseClicks.$inferSelect;
export type Message = typeof messages.$inferSelect;
export type Event = typeof events.$inferSelect;
export type AuditEntry = typeof auditLog.$inferSelect;
export type MediaItem = typeof media.$inferSelect;
