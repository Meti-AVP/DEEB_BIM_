# DEEB BIM — Architecture & Conventions

Production stack (all on Vercel): **Next.js 16.3 (App Router, Turbopack)** · React 19 · TypeScript · Tailwind v4 (+ hand-written design-system classes in `src/app/globals.css`) · **Drizzle ORM + Neon Postgres (HTTP driver)** · **Vercel Blob** (images) · **GSAP 3.15** (+ `@gsap/react`) · Zod 4 · Resend (optional email).

## Non-negotiables (from the PRD)
- DEEB BIM is a **showcase + identity + attribution** site. Checkout/licensing happen on the external store (Lemon Squeezy). Never store card data. Never treat a click as a sale.
- Public purchase CTA must go through **`/api/purchase/redirect/[slug]`** (server creates `deeb_click_id`, appends UTM + custom data, redirects). Direct store URLs are never rendered publicly.
- Sign-in-before-purchase is a site setting (`settings.commerce.requireSignInBeforePurchase`, default **true**). Anonymous users are sent to `/{locale}/signin?returnTo=…` and returned after auth.
- Orders come in via **signed webhooks** (`X-DEEB-Signature` generic contract, and Lemon Squeezy `X-Signature`), matched by click ID → email → unmatched, upserted idempotently by `(provider, external_order_id)`.
- Funnel counts are **deduplicated people**, and "clicked, not confirmed" is labelled as unconfirmed (attribution window default 30 days).
- Optional analytics (`page_view`, `addin_view`) only after consent = `all`. Essential events always recorded server-side.
- No fabricated logos/testimonials/user counts. Stats shown publicly must come from real data (published add-in count, categories, etc.).
- Bilingual **EN/AR with full RTL**; responsive from **320px**; WCAG 2.2 AA intent; reduced-motion respected.

## Next.js 16 rules (verified)
- Routing lives under `src/app/[locale]/…` — `[locale]/layout.tsx` is the **root layout** (renders `<html lang dir>`). `src/proxy.ts` (not middleware) redirects `/` → `/{locale}` and sets the essential visitor cookie `deeb_vid`.
- `params` / `searchParams` / `cookies()` / `headers()` are **async** — always `await`.
- Route Handlers: `export async function GET(req, { params }: { params: Promise<{ slug: string }> })`.
- Server Actions: `"use server"` files in `src/lib/actions/*.ts`. Always re-check auth inside each action. Use `redirect()` / `revalidatePath()` after writes.
- `revalidateTag(tag, "max")` requires 2 args in Next 16; prefer `revalidatePath("/[locale]/…", "page")` or just dynamic rendering (pages here are dynamic because the layout reads cookies).
- Client components need `"use client"`. GSAP only in client components via `useGSAP` from `@/lib/gsap` (plugins already registered there).
- `next/image` remote patterns allow `*.public.blob.vercel-storage.com`. Local images live in `/public/brand/*`.

## i18n
- `src/i18n/config.ts`: `locales`, `isLocale`, `withLocale(locale, path)`, `stripLocale`, `fmtNumber/fmtCurrency/fmtDate/fmtDateTime`.
- Dictionaries: `src/i18n/dictionaries/en.ts` (source of truth, typed) and `ar.ts` (must contain the **same keys**). Server: `const dict = await getDictionary(locale)`; `tpl(dict.account.hello, { name })` for `{placeholders}`. Client: `useLocale()` / `useDict()` from `@/components/site/LocaleProvider`.
- When you need a new string, add it to **both** dictionaries under the right namespace.
- Every internal link must be locale-prefixed: `href={withLocale(locale, "/addins")}`.
- Use logical CSS: `ps-/pe-/ms-/me-/text-start/inset-s-` and `rtl:` variants. Directional icons get `rtl:-scale-x-100`. Never negative letter-spacing in Arabic (handled globally).

## Design system ("Zandvoort" dark-first: deep graphite-black + signal orange-red) — use these classes
Tailwind tokens: `bg-surface-0…4`, `text-fg / fg-2 / fg-3 / fg-4`, `brand-50…950` (`bg-brand-500`, `text-brand-300`, `border-brand-400/30`), `cyan-300/400/500`, `ember-300/400/500`, `success / warn / danger / info`; fonts `font-sans` (Thmanyah Sans), `font-display` (Thmanyah Serif Display), `font-serif` (Thmanyah Serif Text).
Component classes (globals.css): `container-x`, `section`, `divider`, `card` (+`card-hover`, `card-sheen`, `card-solid`), `btn` + `btn-primary | btn-secondary | btn-ghost | btn-danger | btn-cyan | btn-sm | btn-lg | btn-icon`, `input | select | textarea | label | field-error | help | checkbox`, `badge` (+`badge-cyan | badge-ember | badge-success | badge-warn | badge-danger | badge-muted`), `dot`, `eyebrow`, `h-display`, `h-section`, `gradient-text`, `gradient-text-indigo`, `lead`, `prose-dark`, `stat-num`, `table-wrap`/`table`, `nav-link`, `skeleton`, `ring-ember` (rotating conic border for the ONE featured element), `iso-grid`, `ambient`, `tnum`, `bidi-plain`.
Palette: surfaces `#07080c → #222735` (cold near-black), brand orange-red `brand-500 #ff5a2a` (primary CTA fill with near-black text, links/eyebrows use `brand-300/400` on dark), cyan `#22d3ee` for technical accents (logo "B", data), `ember-*` = brand alias, `badge-ember` = solid orange "stamp". Rules: orange is the ONLY accent on a screen besides small cyan technical hints; never put white text on `brand-500` (fails AA — use `#180905`); one primary action per section; glows subtle; never pure black. Do not reintroduce indigo/blue hues.

## Motion (GSAP) — helpers in `src/components/motion/*`
- `<Reveal>` (scroll reveal, `stagger` prop for children), `<Magnetic>` (CTA hover), `<TiltCard>` (glass card w/ sheen + tilt; `as="a" href=…` supported), `<CountUp value>`.
- Durations: micro .2s · UI .4–.6s · reveals .9s `expo.out` · stagger .06–.1. Always guard with `prefersReducedMotion()`.
- Loader (`Loader.tsx`) runs once per session; footer blueprint draws on scroll.

## Data layer
- `src/db/client.ts`: `createDbClient()` → Neon HTTP when `DATABASE_URL` is set; embedded PGlite (`./.pglite`, auto-migrated from `./drizzle`) in local dev otherwise. `src/db/index.ts` exposes the lazy `db`.
- Schema: `src/db/schema.ts` (users, visitors, sessions, auth_tokens, categories, addins, media, events, purchase_clicks, purchases, webhook_logs, messages, settings, audit_log, rate_limits). Types exported (`Addin`, `Purchase`, …).
- `src/lib/data/addins.ts`: `listPublishedAddins(locale, {q, category, sort})`, `getFeaturedAddins`, `getPublishedAddinBySlug`, `getRelatedAddins`, `getPublishedAddinRaw(slug)`, `getCategories`, `getCatalogStats`, `getPublishedSlugs`, admin: `listAllAddins`, `getAddinById`, `getAddinBySlugAny`. `AddinView` is the locale-resolved shape for rendering.
- `src/lib/data/purchases.ts`: `upsertOrder(order, {source, provider})` (idempotent matching), `logWebhook`, `seenProviderEvent`, `listPurchasesForUser`, `listClicksForUser`.
- `src/lib/settings.ts`: `getSiteSettings()` / `saveSiteSettings(patch)` (`SiteSettings` type: brand, about, links, commerce, legal).
- `src/lib/auth/session.ts`: `getCurrentUser()` (memoized), `requireUser()`, `requireAdmin()` (throws `AuthError`), `createSession(userId)`, `destroySession()`, `getCurrentVisitor()`, cookie names `deeb_session`, `deeb_vid`.
- `src/lib/auth/password.ts`: `hashPassword`, `verifyPassword`, `sha256Hex`, `randomToken`, `hashSignal`.
- `src/lib/security.ts`: `rateLimit(key, limit, windowMs)` (Postgres-backed), `clientIp()`, `assertSameOrigin()`.
- `src/lib/attribution.ts`: `newClickId()`, `buildRedirectUrl({...})`, `parseUtm()`.
- `src/lib/webhooks.ts`: `verifyDeebSignature`, `verifyLemonSignature`, `withinTolerance`, `orderSchema`, `lemonToOrder`, `normalizeStatus`.
- `src/lib/audit.ts`: `audit({...})`, `recordEvent({...})`.
- `src/lib/validation.ts`: zod schemas (`registerSchema`, `loginSchema`, `contactSchema`, `profileSchema`, `productSchema`, `publishBlockers`, `fieldErrors`).
- `src/lib/utils.ts`: `cn`, `slugify`, `normalizeEmail`, `linesToArray`, `parseFaqLines`, `renderMarkdown` (safe subset), `siteUrl()`, `isHttpsUrl`.
- `src/lib/email.ts`: `sendEmail()` (no-op without RESEND_API_KEY), `emailShell()`.
- `src/lib/actions/session.ts`: `signOutAction` (form action; hidden `locale` field).

## Env (see `.env.example`)
`DATABASE_URL`, `DATABASE_URL_UNPOOLED`, `NEXT_PUBLIC_SITE_URL`, `SESSION_SECRET`, `ADMIN_BOOTSTRAP_*`, `DEEB_WEBHOOK_SECRET`, `LEMONSQUEEZY_WEBHOOK_SECRET`, `BLOB_READ_WRITE_TOKEN`, `CRON_SECRET`; email: `RESEND_API_KEY` **or** `SMTP_HOST/SMTP_PORT/SMTP_USER/SMTP_PASS` (Gmail App Password), `EMAIL_FROM`, `OWNER_NOTIFY_EMAIL`; Google sign-in: `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`. Seed switches (not env for the app): `SEED_DEMO=1`, `SEED_PUBLISH=1`.

**No dummy data rule:** `npm run db:seed` only ensures the PRD categories and the bootstrap admin. Sample add-ins exist solely behind `SEED_DEMO=1` for local previews. The home stats strip renders only when ≥1 add-in is published; the featured grid hides when empty; the catalog shows its empty state. Admin → Integration shows presence-only booleans for secrets (email provider, Google) — never values.

## Commands
`npm run dev` · `npm run typecheck` · `npm run lint` · `npm run build` · `npm run db:generate` → `npm run db:migrate` (uses unpooled URL) · `npm run db:seed` (categories + admin only; `SEED_DEMO=1 SEED_PUBLISH=1 npm run db:seed` for the sample catalog locally).
