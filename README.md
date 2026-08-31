# DEEB BIM — deepbm.com

**EN** · Showcase, identity and purchase-attribution site for DEEB BIM's Revit / Dynamo / HVAC add-ins. The site presents the catalog (bilingual EN/AR with full RTL), lets customers create an account (email + password or Google), sends every purchase through a tracked redirect to the external store (Lemon Squeezy), and records confirmed orders from signed webhooks so customers see their licenses in their account and the owner sees a de-duplicated funnel in the admin.

**AR** · موقع عرض وهوية وإسناد للمشتريات لإضافات DEEB BIM. الدفع والترخيص يتمّان على المتجر الخارجي؛ الموقع لا يخزّن بيانات بطاقات أبدًا.

Checkout, invoices and license keys live on the store. The site never stores card data and never treats a click as a sale. The site ships with **no demo content**: the catalog is whatever the owner publishes in the admin.

---

## Stack

| Layer | Choice |
| --- | --- |
| Framework | Next.js 16 (App Router, Turbopack), React 19, TypeScript |
| Styling / motion | Tailwind v4 + design-system classes in `src/app/globals.css` ("Zandvoort" theme: deep graphite-black surfaces, signal orange-red brand `#ff5a2a`, cyan `#22d3ee` only as a small technical accent), GSAP 3 (`@gsap/react`) |
| Hero | Three.js (`three@0.185`) isometric scene in a client component; `public/brand/hero-cover-sm.webp` is the SSR / reduced-motion / no-WebGL fallback |
| Data | Drizzle ORM + Neon Postgres (HTTP driver); embedded PGlite for local dev |
| Files | Vercel Blob (product images) |
| Email | Resend **or** SMTP (e.g. Gmail App Password) — optional, no-op when unset |
| Auth | Email + password sessions; optional Google OAuth sign-in |
| Validation | Zod 4 |
| Hosting | Vercel (cron in `vercel.json`) |

Architecture, conventions and the data-layer API are documented in [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md).

## Repository map

```
src/app/[locale]/…          public pages, account, admin (root layout renders <html lang dir>)
src/app/api/…               route handlers: webhooks, purchase redirect, auth (Google), events, consent, cron, health
src/proxy.ts                locale redirect + essential visitor cookie (Next 16 proxy, not middleware)
src/lib/actions/*           Server Actions (auth, account, contact, admin/*)
src/lib/data/*              data layer (addins, purchases, admin, analytics)
src/db/schema.ts            Drizzle schema · drizzle/ holds generated migrations
src/i18n/dictionaries/*     en.ts (source of truth) + ar.ts (same keys)
scripts/seed.ts             categories + bootstrap admin (sample catalog only with SEED_DEMO=1)
scripts/test-email.ts       sends a test message through the configured email provider
scripts/mock-google.mjs     local stand-in for Google OAuth endpoints (development only)
public/brand/*              static brand assets (hero fallback, OG image, email header, logo mark)
```

---

## Local setup

Requirements: Node ≥ 20.9 (Node 24 recommended). A Neon Postgres database is needed for production; for local development you can skip it entirely — when `DATABASE_URL` is empty the app (and `db:seed`) use an **embedded PGlite database** in `./.pglite` with the migrations from `./drizzle` applied automatically.

```bash
npm install
cp .env.example .env.local        # then edit the values (see the env table below)
```

### Zero-setup local development (no Neon)

```bash
cp .env.example .env.local       # leave DATABASE_URL empty; set ADMIN_BOOTSTRAP_* and SESSION_SECRET
npm run db:seed                  # categories + admin user (no demo products)
npm run dev                      # http://localhost:3000 → redirects to /en (use localhost, not 127.0.0.1)
```

Want something to look at? Insert the four sample add-ins (drafts) and publish them — **local previews only**:

```bash
# macOS / Linux / Git Bash
SEED_DEMO=1 SEED_PUBLISH=1 npm run db:seed
```

```powershell
# Windows PowerShell
$env:SEED_DEMO='1'; $env:SEED_PUBLISH='1'; npm run db:seed
```

The embedded database lives in `./.pglite` (git-ignored) and is for development only — production always uses Neon.

### With Neon

```bash
# option A — generate SQL migrations and apply them (recommended; commits ./drizzle)
npm run db:generate
npm run db:migrate            # uses DATABASE_URL_UNPOOLED

# option B — push the schema directly (quick local iteration, no migration files)
npm run db:push

npm run db:seed               # categories + admin user from ADMIN_BOOTSTRAP_*
npm run dev
```

Notes on the seed:

- The default run is **production-safe**: it only ensures the four PRD categories (real taxonomy, updated in place) and the bootstrap admin (created if missing; an existing user only gets the admin role — its password is never changed). It prints a summary of what it did.
- `SEED_DEMO=1` additionally inserts four sample add-ins as **drafts** (skipped when the slug already exists). `SEED_PUBLISH=1` (together with `SEED_DEMO=1`) publishes them. Never use these in production.
- A product can only be published once it has an `https://` external store URL and the required bilingual content (see *Publish rules* below).
- Change the bootstrap admin password after the first sign-in (Admin → Settings).

Quality gates:

```bash
npm run typecheck             # next typegen + tsc --noEmit
npm run lint                  # eslint
npm run build
```

---

## Environment variables

Copy `.env.example`; every variable is documented there. Summary:

| Variable | Required | Purpose |
| --- | --- | --- |
| `DATABASE_URL` | prod | Neon **pooled** connection string (runtime queries). Empty locally → embedded PGlite |
| `DATABASE_URL_UNPOOLED` | prod | Neon **direct** connection string (migrations) |
| `NEXT_PUBLIC_SITE_URL` | yes | `http://localhost:3000` locally, `https://deepbm.com` in production (canonicals, sitemap, OG, OAuth redirect, email links) |
| `SESSION_SECRET` | yes | `openssl rand -hex 32` — hashes session signals and IP/UA |
| `ADMIN_BOOTSTRAP_EMAIL` / `ADMIN_BOOTSTRAP_PASSWORD` / `ADMIN_BOOTSTRAP_NAME` | seed | first admin account created by `db:seed` |
| `DEEB_WEBHOOK_SECRET` | prod | shared secret for the generic webhook (`X-DEEB-Signature`) |
| `LEMONSQUEEZY_WEBHOOK_SECRET` | prod | signing secret from the Lemon Squeezy webhook |
| `BLOB_READ_WRITE_TOKEN` | prod | Vercel Blob token (image uploads in the admin) |
| `CRON_SECRET` | prod | bearer secret Vercel sends to `/api/cron/cleanup` |
| `RESEND_API_KEY` | optional | email via Resend (takes precedence over SMTP) |
| `SMTP_HOST` / `SMTP_PORT` / `SMTP_USER` / `SMTP_PASS` | optional | email via SMTP (Gmail App Password, see below) |
| `EMAIL_FROM` | optional | sender, e.g. `DEEB BIM <no-reply@deepbm.com>` (with Gmail, use the Gmail address) |
| `OWNER_NOTIFY_EMAIL` | optional | receives contact-form and order notifications |
| `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` | optional | enables the "Continue with Google" button (hidden when either is empty) |
| `GOOGLE_AUTH_URL` / `GOOGLE_TOKEN_URL` / `GOOGLE_USERINFO_URL` | dev only | endpoint overrides for `scripts/mock-google.mjs`; leave empty in production |
| `SEED_DEMO` / `SEED_PUBLISH` | dev only | seed switches (not read by the app) |

Admin → **Integration** shows presence-only status for the webhook secrets, Blob, the resolved email provider (*Resend* / *SMTP* / not configured) and Google sign-in — values are never displayed.

### Email setup

Nothing is required to run the site: when no provider is configured, emails (password reset, contact notifications) are skipped and logged. Pick one:

**Option A — Resend**

1. Create an account at resend.com and verify the `deepbm.com` domain (DNS records shown by Resend).
2. Create an API key → `RESEND_API_KEY`. Set `EMAIL_FROM="DEEB BIM <no-reply@deepbm.com>"` and `OWNER_NOTIFY_EMAIL`.

**Option B — Gmail with an App Password (SMTP)**

1. Open your Google Account → **Security**.
2. Turn on **2-Step Verification** (App Passwords are only offered once 2-Step Verification is enabled).
3. Security → **2-Step Verification** → **App passwords** (or type "App passwords" in the account search box).
4. Create an app password named **DEEB BIM**. Google shows a **16-character password** once — copy it (spaces can be dropped).
5. Set:
   ```
   SMTP_HOST="smtp.gmail.com"
   SMTP_PORT="465"
   SMTP_USER="you@gmail.com"
   SMTP_PASS="the 16-character app password"
   EMAIL_FROM="DEEB BIM <you@gmail.com>"       # Gmail rewrites other senders
   OWNER_NOTIFY_EMAIL="you@gmail.com"
   ```
6. Verify: `npx tsx scripts/test-email.ts you@gmail.com`, and check the *Email provider* row in Admin → Integration.

Gmail's free sending limit (about 500 messages/day) is ample for transactional mail; switch to Resend with a verified domain if volume grows.

### Google sign-in setup

1. Google Cloud Console → create/select a project → **APIs & Services → OAuth consent screen**: External, app name "DEEB BIM", support email, scopes `openid`, `email`, `profile`; **publish** the app (otherwise only listed test users can sign in).
2. **APIs & Services → Credentials → Create credentials → OAuth client ID → Web application**:
   - Authorized JavaScript origins: `https://deepbm.com` (add `http://localhost:3000` for local testing)
   - Authorized redirect URIs: `https://deepbm.com/api/auth/google/callback` (and `http://localhost:3000/api/auth/google/callback`)
3. Copy the client ID and secret into `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET`. `NEXT_PUBLIC_SITE_URL` must match the origin used in the redirect URI.
4. Redeploy. The "Continue with Google" button appears on the sign-in and register pages; accounts are matched by verified email.

Locally without real credentials: `node scripts/mock-google.mjs` and set the `GOOGLE_*_URL` overrides listed in `.env.example`.

---

## Deploying to Vercel

1. **Import the repository** in Vercel (framework preset: Next.js — also declared in `vercel.json`). Keep the default build command (`next build`).
2. **Add Neon** — Project → *Storage* → *Create database* → Neon. Vercel injects `DATABASE_URL` and `DATABASE_URL_UNPOOLED` into every environment.
3. **Add Blob** — *Storage* → *Create store* → Blob. Vercel injects `BLOB_READ_WRITE_TOKEN`.
4. **Environment variables** (Project → Settings → Environment Variables), for *Production* (and *Preview* if you use preview deployments): everything marked *prod* / *yes* in the table above, plus the email and Google variables you chose.
5. **Migrations** — run them once against the production database from your machine, then deploy:
   ```bash
   npm i -g vercel && vercel link
   vercel env pull .env.production.local      # pulls the Neon URLs + secrets
   npm run db:migrate                          # or db:push
   ```
   (`drizzle-kit` reads `.env` files via dotenv; point `DATABASE_URL_UNPOOLED` at the production database.)
6. **Deploy** (push to the production branch or `vercel --prod`).
7. **Seed once** with the same pulled env file — categories + admin only, no demo data:
   ```bash
   npm run db:seed
   ```
8. **Custom domain** — Project → Settings → Domains → add `deepbm.com` (and `www.deepbm.com` redirecting to the apex). Update the DNS records Vercel shows; SSL is automatic. Make sure `NEXT_PUBLIC_SITE_URL` matches (`https://deepbm.com`).
9. **Cron** — `vercel.json` schedules `GET /api/cron/cleanup` daily at 03:00 UTC. Vercel sends `Authorization: Bearer $CRON_SECRET` automatically; the route rejects anything else.

### Production checklist

- [ ] `npm run db:seed` was run **without** `SEED_DEMO` — no sample products in the production database (Admin → Products lists only real add-ins).
- [ ] `NEXT_PUBLIC_SITE_URL=https://deepbm.com` (no trailing slash).
- [ ] `SESSION_SECRET` is a fresh 64-hex value, never the example one.
- [ ] `DEEB_WEBHOOK_SECRET`, `LEMONSQUEEZY_WEBHOOK_SECRET`, `CRON_SECRET` set to strong random values; the Lemon Squeezy webhook uses the same signing secret.
- [ ] Migrations applied (`npm run db:migrate`) and `/api/health` returns `{ ok: true, db: true }`.
- [ ] Bootstrap admin created; password changed after the first sign-in (Admin → Settings); `ADMIN_BOOTSTRAP_PASSWORD` removed from Vercel afterwards.
- [ ] Blob store connected (`BLOB_READ_WRITE_TOKEN`) — test an image upload in Admin → Products.
- [ ] Email provider configured and verified (Admin → Integration shows *Resend* or *SMTP*; send yourself a password reset).
- [ ] Google sign-in (if used): redirect URI matches, consent screen published.
- [ ] Webhook verified: Admin → Integration → **Send test order** and a real Lemon Squeezy test-mode order both appear (test orders are excluded from metrics).
- [ ] Site settings filled in (Admin → Site): founder bio, links, **external store URL** (the default `https://lemonsqueezy.com` is only a stand-in until you set the real store), legal texts.
- [ ] `/en`, `/ar`, `/sitemap.xml`, `/robots.txt` render; `/en/admin` asks you to sign in.

---

### Which domain do I register with Google?

`siteUrl()` resolves to `NEXT_PUBLIC_SITE_URL` → else Vercel's **stable production domain** (`VERCEL_PROJECT_PRODUCTION_URL`, e.g. `deeb-bim.vercel.app`) → else localhost. It never uses the random per-deployment URL, so only one domain has to be registered at a time. After deploying, open **Admin → Integration**: it prints the exact redirect URI for the live domain with a copy button. Preview deployments reuse the production domain for OAuth callbacks, so Google sign-in on a preview URL finishes on the production site — expected, and it does not affect the live site.

## Push to GitHub

```bash
git init                                  # if not already a repository
git add -A
git commit -m "DEEB BIM"
git branch -M main
git remote add origin https://github.com/Meti-AVP/DEEB_BIM_.git
git push -u origin main
```

`.gitignore` excludes `.env*` (with an explicit `!.env.example` so the template *is* committed), `.pglite/`, `.next/`, `.email-test/`, `node_modules`, `*.tsbuildinfo` and `.vercel`. Never commit `.env.local` or the pulled `.env.production.local` — real secrets belong only in the Vercel dashboard.

---

## Lemon Squeezy setup

Per product:

1. Create the product and its variant in Lemon Squeezy and copy the **checkout (buy) URL** (`https://<store>.lemonsqueezy.com/checkout/buy/<variant-uuid>` or `/buy/<uuid>`).
2. In DEEB BIM → Admin → Products → *Commerce* tab, paste it into **External store URL** and copy the numeric **variant ID** into *Lemon Squeezy variant ID*. The variant ID lets webhooks resolve the product even when checkout custom data was tampered with.
3. Publish the product. The public purchase button always goes through `/api/purchase/redirect/{slug}`; the store URL itself is never rendered publicly. The redirect appends `utm_*` parameters plus `checkout[custom][deeb_click_id]` and `checkout[custom][addin_slug]`, which Lemon Squeezy echoes back in `meta.custom_data`.

Webhook (once per store):

- Lemon Squeezy → Settings → Webhooks → **Add endpoint**
  - URL: `https://deepbm.com/api/webhooks/lemonsqueezy`
  - Signing secret: any strong value; set the same value as `LEMONSQUEEZY_WEBHOOK_SECRET` in Vercel.
  - Events: `order_created`, `order_refunded`, `subscription_created`, `subscription_updated`, `subscription_cancelled`, `subscription_resumed`, `subscription_expired`, `subscription_paused`, `subscription_unpaused`, `license_key_created`, `license_key_updated`.
- Signature: `X-Signature` = HMAC-SHA256 (hex) of the raw body with the signing secret. Deliveries are de-duplicated by `meta.webhook_id`; out-of-order events (an older `updated_at` than the stored one) are ignored.
- Test mode orders (`test_mode: true`) are stored with `is_test = true` and excluded from every metric.

Admin → *Integration* shows both webhook URLs, the last accepted/rejected deliveries, products missing a store URL, and a **Send test order** button that runs an order through matching end-to-end.

---

## Generic webhook contract (`POST /api/webhooks/purchase`)

For any other store or a manual bridge. `GET` on the endpoint returns this contract as JSON.

Headers:

| Header | Value |
| --- | --- |
| `Content-Type` | `application/json` |
| `X-DEEB-Signature` | `sha256=<hex HMAC-SHA256 of the exact raw body using DEEB_WEBHOOK_SECRET>` |
| `X-DEEB-Event-Time` | **required** — ISO-8601 or unix timestamp of the delivery; rejected if missing or more than 5 minutes off (replay protection) |

Body:

```json
{
  "order_id": "INV-10042",
  "email": "buyer@example.com",
  "addin_slug": "bim-to-hap-gateway",
  "variant_id": "123456",
  "amount": 149.0,
  "currency": "USD",
  "license_status": "active",
  "click_id": "clk_9f3a…",
  "purchased_at": "2026-08-27T10:15:00Z",
  "external_platform": "mystore",
  "event_id": "evt_01J…",
  "event_time": "2026-08-27T10:15:02Z",
  "customer_ref": null,
  "is_test": false
}
```

Rules:

- `order_id` + provider is the idempotency key: re-sending the same order updates status/amount, never duplicates.
- `event_id` de-duplicates deliveries; when omitted, the SHA-256 of the raw body is used.
- `license_status` accepts `active | paid | pending | refunded | cancelled | expired | revoked` (store aliases are normalised).
- Matching order: `click_id` → buyer email → unmatched (visible in Admin → Purchases → *Unmatched* for manual linking). A click that belongs to a different product than the resolved add-in is not used for attribution.
- Orders written through this endpoint are always stored under provider `deeb`; `external_platform` is kept in the order's metadata.
- Responses: `200 { ok, created, matchStatus, warnings }` or `{ ok, duplicate }`, `400` invalid payload / stale, `401` bad signature, `413` body too large (64 KB).

Example signer (Node):

```js
const crypto = require("node:crypto");
const raw = JSON.stringify(body);
const sig = "sha256=" + crypto.createHmac("sha256", process.env.DEEB_WEBHOOK_SECRET).update(raw).digest("hex");
await fetch("https://deepbm.com/api/webhooks/purchase", {
  method: "POST",
  headers: { "content-type": "application/json", "x-deeb-signature": sig, "x-deeb-event-time": new Date().toISOString() },
  body: raw,
});
```

---

## Admin guide

Sign in with the bootstrap admin at `/en/admin` (or `/ar/admin`). Every admin page and action re-checks the admin role on the server.

**Add a product** (Admin → Products → *New product*):

1. *Basics* — English name (the slug is derived automatically), category, version, release status (`stable | beta | coming soon`), featured flag, sort order.
2. *Content (EN)* / *Content (AR)* — summary, description (Markdown subset: headings, lists, links, bold), feature lines, workflow steps, compatibility lines, limitations, FAQ (`Question | Answer` per line).
3. *Commerce* — price label per language (free text, e.g. "Annual license · see store for pricing"), **External store URL** (`https://…`), Lemon Squeezy variant ID.
4. *Media* — cover image (drag & drop → Vercel Blob; keep a descriptive alt), gallery screenshots (one per line with optional `| alt`), demo video URL (YouTube/Vimeo), documentation URL. Only `http(s)` URLs are accepted.
5. *SEO* — optional title/description overrides per language.
6. Save as draft, then **Publish**.

**Publish rules** — a product can be published only when it has: Arabic name, EN+AR summary, EN+AR description, EN features, EN workflow, compatibility, and an `https://` external store URL. Publishing is refused with the list of missing fields; if a published product later loses a required field it falls back to draft. Products without a store URL show a disabled "Purchase link not available" button publicly and are listed under Admin → Integration → *Products missing a store URL*.

**Empty site behaviour** — with no published add-ins the home page hides the stats strip and the featured grid, and the catalog shows its empty state; nothing placeholder is ever rendered. The founder bio/story and the store name shown publicly come from Admin → Site (the defaults are the owner's real texts and are editable).

Other admin areas: **Overview** (traffic, funnel with de-duplicated people, top products, recent activity), **People** (visitors/registered/clicked/confirmed segments, CSV export; "confirmed" follows the attribution window in Site settings), **Purchases** (filters, manual linking of unmatched orders, CSV import/export), **Messages** (contact inbox), **Media** (Blob library), **Site** (brand, founder/about, links, commerce settings incl. *require sign-in before purchase* and the attribution window, legal texts), **Integration** (webhooks, secret/email/Google status, test order), **Settings** (your profile/password, additional admins, audit log).

---

## Operations

- **Health** — `GET /api/health` → `{ ok, db, time }` (503 when the database is unreachable). Point uptime monitoring here.
- **Cron cleanup** — `GET /api/cron/cleanup` (daily, bearer `CRON_SECRET`): deletes expired/revoked sessions (>7 days), old rate-limit windows, used/expired auth tokens, optional analytics events older than 365 days, webhook logs older than 90 days, and **processes account-deletion requests older than 30 days** (customer rows are anonymised, sessions revoked, purchase emails cleared). Safe to trigger manually: `curl -H "Authorization: Bearer $CRON_SECRET" https://deepbm.com/api/cron/cleanup`.
- **Backups** — managed by Neon (point-in-time restore / branching from the Neon console). No application-level backup job is needed; export CSVs from the admin for offline copies.
- **Rate limits & abuse** — Postgres-backed fixed windows for sign-in (per IP, per email, plus a failure-only lockout of 10 wrong passwords / 15 min), registration, password reset and forgot-password (per IP, per email, per pair). Credential endpoints fail closed if the limiter is unavailable.
- **Privacy** — one essential first-party cookie (`deeb_vid`); optional analytics only after consent = *all* (current cookie value is authoritative). IP/UA are stored as salted hashes (`SESSION_SECRET`).
- **Logs** — webhook deliveries are recorded in `webhook_logs` and surfaced in Admin → Integration; admin actions in the audit log (Admin → Settings).
