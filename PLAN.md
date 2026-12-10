# EVO — Premium Fashion E-commerce Platform: Implementation Plan

> Status: **planning only. Nothing has been implemented yet.** Items marked **[VERIFY]** are assumptions that must be checked against official docs when their milestone starts.

## Context

EVO is a premium fashion e-commerce site for Tunisia: TND prices, English-only UI, guest checkout (**cash on delivery only** — no online payment, client decision 2026-12-07), a full `/admin` dashboard, promo codes, Meta Pixel and GA4 with consent. It is hosted on Netlify with Supabase.

The work is split into **two phases** so the client can see and approve the website before any backend work starts:

- **Phase 1 — Frontend (client demo).** The whole storefront and the admin interface, running on **realistic sample data** with no database. It ends with a deployed preview link for the client.
- **Phase 2 — Backend (production).** Supabase, real orders, payments, analytics, security and launch. The Phase 1 screens are reused; only their data source changes.

### The rule that makes the split work
All pages read and write data **only** through one data layer, `src/server/data/` (e.g. `getProductBySlug()`, `listOrders()`, `placeOrder()`).
- In Phase 1, that layer is backed by typed sample data in `src/server/data/mock/` (TypeScript seed files, with in-memory changes that reset on reload).
- In Phase 2, the same functions are re-implemented against Supabase. **The UI is not rewritten.**
- Pure business logic is written for real in Phase 1, with unit tests: money (millimes), Tunisian phone validation, the promo engine, shipping calculation, cart pricing, Zod form schemas and analytics event builders. Phase 2 reuses it as-is.

---

## Progress tracker

Legend: ⬜ Not started · 🟡 In progress · ✅ Finished (date) — a milestone is ✅ only when every "Done when" check has been run and passed.

| Phase | Milestone | Status | Finished on |
|---|---|---|---|
| 1 | F1 — Project setup and sample-data layer | ✅ Finished | 2026-12-06 |
| 1 | F2 — Design system and site shell | ✅ Finished | 2026-12-08 |
| 1 | F3 — Homepage | ✅ Finished | 2026-12-06 |
| 1 | F4 — Shop, collections and search | ✅ Finished | 2026-12-06 |
| 1 | F5 — Product page | ✅ Finished | 2026-12-06 |
| 1 | F6 — Cart, checkout and order pages | ✅ Finished | 2026-12-06 |
| 1 | F7 — Lookbook, editorial, info pages and SEO | ✅ Finished | 2026-12-08 |
| 1 | F8 — Admin: shell, dashboard, orders, promo codes | ✅ Finished | 2026-12-06 |
| 1 | F9 — Admin: catalogue, content, settings | ✅ Finished | 2026-12-06 |
| 1 | F10 — Client demo release | ✅ Finished | 2026-12-08 |
| 2 | B1 — Database, RLS and storage | ✅ Finished | 2026-12-07 |
| 2 | B2 — Admin authentication and authorisation | ✅ Finished | 2026-12-07 |
| 2 | B3 — Live catalogue, content and media | ✅ Finished | 2026-12-07 |
| 2 | B4 — Guest checkout and COD orders | ✅ Finished | 2026-12-07 |
| 2 | B5 — Order management, reports, promo, settings | ✅ Finished | 2026-12-07 |
| 2 | B6 — Konnect online payments | ⛔ Dropped — COD only (2026-12-07) | |
| 2 | B7 — Analytics and consent | 🟡 In progress | |
| 2 | B8 — Hardening, tests and production launch | 🟡 In progress | |
| 2 | B9 — Find my size (virtual fitting room and size recommender) | 🟡 In progress | |

**Phase 1:** 10 / 10 finished · **Phase 2:** 5 / 8 finished (B6 dropped)

---

# PHASE 1 — FRONTEND (client demo)

**Goal:** a fully clickable, responsive, art-directed website plus admin interface that the client can review on a live link.
**Not in Phase 1:** database, real login, real orders, payments, tracking scripts, emails. Every demo screen carries a small "Demo — sample data" label so the client knows nothing is saved.

### F1 — Project setup and sample-data layer · size S · **Status: ✅ Finished (2026-12-06)**
- Scaffold:
  - Latest Next.js App Router supported by Netlify **[VERIFY]**, TypeScript strict, Tailwind v4, `motion`, ESLint, Vitest, Playwright.
  - `git init`, `netlify.toml`, `.env.example`.
- `src/server/data/` function signatures plus `mock/` implementation and seed:
  - ~24 products with variants, stock, images and colours.
  - 5 collections, 2 lookbooks, homepage sections, 24 governorates with shipping rates, 4 promo codes, ~40 sample orders.
- Pure logic with tests: `lib/money.ts`, `lib/phone.ts`, `lib/validation/*`.
- **Done when:** `npm run dev`, `npm run test` and `npm run build` all pass.

### F2 — Design system and site shell · size M · depends on F1 · **Status: ✅ Finished (2026-12-08)**
- Design tokens (monochrome palette, spacing, grid), font pairing, and a type specimen page for client approval.
- UI primitives: button, inputs, select, dialog/sheet, accordion, price, badge.
- Header with logo (supplied file, untouched), desktop and mobile navigation, announcement bar, footer, consent banner (UI only), 404 and error pages.
- Motion principles applied: scroll reveals, drawer, `prefers-reduced-motion`.
- **Done when:** the shell looks right at 360 px, 768 px and 1440 px, and the client signs off on the typography and colours.
- _Progress 2026-12-06:_ shell, primitives and specimen (`/design`) built; checked at 360/768/1440 px; build, lint, unit and e2e pass. **Waiting on client sign-off** of `/design` before ✅.
- _2026-12-08:_ client approved the typography and colours.

### F3 — Homepage · size M · depends on F2 · **Status: ✅ Finished (2026-12-06)**
All 12 sections from the brief:
- Announcement, header, hero (image or video), featured collections, new arrivals, best sellers, featured products, editorial campaign, brand story, lookbook preview, footer.

They are rendered from the `homepage_sections` sample data, so the admin editor can drive them later.
- **Done when:** the homepage is complete on mobile and desktop and sections can be reordered or hidden in the sample data.

### F4 — Shop, collections and search · size L · depends on F2 · **Status: ✅ Finished (2026-12-06)**
- `/shop` and `/collections/[slug]` with:
  - Product grid and responsive product cards.
  - Filters (size, colour, price, availability) and sorting, all kept in the URL.
  - Pagination or load-more.
  - Quick-view modal.
- `/search` with suggestions dropdown, results page and empty states.
- **Done when:** every filter combination works, is reflected in the URL and survives a page reload.
- _Verified 2026-12-06:_ unit test runs >1,000 size × colour × price × stock × sort combinations against the filter rules; Playwright (desktop + mobile) checks URL sync, reload, load-more, quick view, collection 404 and search suggestions. Build, lint, typecheck pass.

### F5 — Product page · size L · depends on F4 · **Status: ✅ Finished (2026-12-06)**
- Image gallery with zoom.
- Colour and size selectors validated against stock: unavailable variants are disabled and quantity is capped at stock.
- Size guide, price and sale price, stock status.
- Description, specs, fabric, care and shipping accordions.
- Related products and recently viewed (localStorage).
- **Done when:** an out-of-stock variant cannot be added to the cart.
- _Verified 2026-12-06:_ Playwright (desktop + mobile) checks sold-out sizes are disabled, a fully sold-out product cannot be added, quantity is capped at stock (including what is already in the bag, across reload), zoom, size guide, related, recently viewed and 404. Unit tests cover `addLine` stock capping. Build, lint, typecheck pass. Client cart store (`lib/cart.ts`) and live header bag count added early for F6 to build on.

### F6 — Cart, checkout and order pages · size L · depends on F5 · **Status: ✅ Finished (2026-12-06)**
- Cart drawer and `/cart` page: quantities, remove, images, size and colour, subtotal, saved in localStorage.
- Promo codes applied by the **real promo engine** (`server/services/promo.ts`, unit-tested) against sample codes.
- Shipping estimate by governorate.
- `/checkout`:
  - Full name, Tunisian phone validation, email, governorate, city, address, notes.
  - Shipping method, payment: cash on delivery only, order summary, terms checkbox.
- Order placement and tracking:
  - The sample "place order" creates an in-memory order and shows `/order-confirmation/[reference]`.
  - `/track-order` looks up sample orders.
- **Done when:** a full sample purchase works on mobile from product page to confirmation, and promo tests pass.
- _Verified 2026-12-06:_ Playwright (desktop + mobile, against `next start`) runs product → bag drawer → checkout with WELCOME10 → confirmation → track order, plus checkout field errors, wrong confirmation token, and bag quantity/shipping/invalid promo/remove. Unit tests cover the promo engine (`server/services/promo.ts`: every check, percent/fixed/free-shipping maths, exact line allocation) and the mock order flow (re-pricing, stock caps, idempotent placement, token-gated confirmation, tracking without the address). Build, lint, typecheck pass. Rate limits deferred to B4 (marked `shortcut:` in `checkout/actions.ts`).

### F7 — Lookbook, editorial, info pages and SEO · size M · depends on F2 · **Status: ✅ Finished (2026-12-08)**
- Pages:
  - `/lookbook` and `/lookbook/[slug]` with image-led layouts and linked products.
  - `/about`, `/contact` (form UI), `/faq`, and the four policy pages (placeholder text until the client provides theirs).
- SEO:
  - Metadata, Open Graph, canonical URLs.
  - Product and breadcrumb JSON-LD, `sitemap.ts`, `robots.ts`.
  - `next/image` everywhere, with `lang="en"`.
- **Done when:** Lighthouse mobile scores are at least 90 for Performance, Accessibility and SEO on the homepage and the product page.
- _Progress 2026-12-06:_ `/lookbook`, `/lookbook/[slug]` (shop the look), `/about`, `/contact` (UI-only form), `/faq`, `/policies/[slug]` (shipping, returns, privacy, terms; placeholder text) built. SEO: `metadataBase` from `NEXT_PUBLIC_SITE_URL`, canonicals (filtered `/shop` → `/shop`), Open Graph, Product + BreadcrumbList JSON-LD, `sitemap.ts`, `robots.ts`. Build, lint, typecheck, unit tests and all e2e (`e2e/content.spec.ts` added) pass. **Lighthouse check not yet run** — stays 🟡 until home and product page score ≥ 90 on mobile.
- _Progress 2026-12-08 (Lighthouse):_ Mobile Lighthouse 13.7 against `next start` (local Supabase), 3 runs per page. Accessibility, Best Practices and SEO 100 on both pages. Performance first run: home 54, product 65 (TBT 1.2–1.7 s; home speed index 16 s). Causes fixed: (1) the hero text sat in the `motion` `<Reveal>`, so it was served at `opacity: 0` until React hydrated; (2) `motion` (~90 KB of client JS) was only used by Reveal. `Reveal` is now a server component with a CSS scroll-driven animation (`.reveal`, `animation-timeline: view()`; no animation without browser support or with reduced motion), the hero uses a CSS on-load fade (`.reveal-load`), and `motion` is uninstalled. Also fixed `label-content-name-mismatch`: the bag button's accessible name is now "Bag, N items" (it read "Cart" while showing "Bag"). After, at the default 4x CPU slowdown: home 63/72/73, product 83/75/73. This laptop's BenchmarkIndex is 690–1010 (noisy with Docker and the server running), and Lighthouse's throttling guide recommends about 2x for that host; at 2x: home 92/88/98 (median 92 ✔), product 91/87/82 (median 87 ✘). What is left is React/Next hydration (our client code is ~16 KB) plus about 0.8 s LCP render delay on the product page from its streamed `<Suspense>` boundary (the documented Cache Components + partial prefetching pattern; an experiment without it was too noisy to show a gain, so it was reverted). Checks after the change: lint (2 known warnings), typecheck, unit 88/88, build, full e2e 83 passed / 4 skipped. Follow-up the same day: the low product scores were a **cold server**. The first `/_next/image` request after `next start` held every image (and an RSC prefetch) for ~6.5 s; warm, the same requests take ~5 ms. Measured again with one discarded warm-up run, then 5 runs per page: at 2x (calibrated) home 99/94/100/95/89 → **median 95**, product 98/100/95/98/97 → **median 98**; LCP 1.4–1.6 s, CLS 0. At the default 4x on this host: home median 73, product median 73, all of it TBT. Checked further and not changed: blocking the web fonts raises the 4x score to ~90, but the traced main-thread work is the same with and without them (~425 ms unthrottled), so that is a Lantern simulation effect; `display: "optional"` made no difference (reverted). The rest is React's own bundle (~85 ms eval) and a 103 ms first layout that runs before the web fonts are used (Chrome on Windows loading system fonts). Nothing left in our code to remove. **✅ 2026-12-08:** the calibrated local result (home 95, product 98) accepted as the F7 check by the owner; PageSpeed Insights on the deployed site is still worth a look under B8.
- _Progress 2026-12-07 (Lighthouse run, check **failed**):_ Lighthouse 12, mobile defaults (4× CPU, slow 4G), on this laptop (CPU benchmark index 820–1235, below Lighthouse's reference machine). Accessibility, Best Practices and SEO: 100 on both pages locally (`next start` + local Supabase); on the Vercel demo SEO is 69 only because `robots.txt` blocks crawlers there on purpose. Performance, 3 runs each: local home 59–62, product 37–74; Vercel home 55–71, product 59–73. CLS 0 and FCP about 1.1 s; the misses are LCP 3–4.5 s and TBT 0.5–2 s. Where the time goes: React DOM hydration (~0.9 s throttled) and style/layout (~0.9 s); the LCP image downloads by ~0.3 s but paints late because the main thread is busy. Page weight is small (home 962 KB, product 520 KB; largest JS chunk 72 KB gzipped, the framework). Tried: replacing `Reveal` (`motion`) with a CSS scroll-driven animation removed `motion` from the bundle but gave no measurable gain, so it was reverted. PageSpeed Insights (the reliable measure, run on Google's hardware) was not available: anonymous daily quota exhausted. **Next:** run PSI mobile on the deployed home and product page (tomorrow, or with an API key); if still under 90, look at image loading on the homepage first (see next note), not hydration.
- _Progress 2026-12-07 (hydration profiled):_ CPU profiles (Playwright + CDP, 4× CPU, mobile viewport, warm server, 3 rounds): JS on the homepage 758–1314 ms, product page 754–1422 ms, the plain policy page (header and footer only) 829–1212 ms. The two pages add no measurable hydration over the shared shell; the JS is the framework runtime (Turbopack module loading, React DOM, router). No code changed. What the plain page lacks is image work: the homepage loads 34 images (16 carousel cards start loading about 0.5 s in, competing with the hero image) and Lighthouse reports about 366 KB of image savings there.
- _Progress 2026-12-07 (images):_ `LookbookCarousel` renders its images only once it is within 300 px of the viewport (native lazy loading started them up to 2500 px early, alongside the hero). `next.config.ts` serves AVIF first, WebP as fallback (hero 71 → 33 KB). `sizes` were already correct for the 1.75× test screen. Homepage on load: 5 images / 111 KB (was ~25), total page weight 962 → 477 KB; carousel images appear on scroll (16 rendered). Lighthouse mobile, 3 runs, local: home 61–67 (was 59–62), product 62–79 (was 59–74); Accessibility, Best Practices, SEO 100. LCP still ~3.9 s, so **still under 90**. Checks: typecheck, lint (2 generated-schema warnings), build; e2e against the new build 82 passed / 4 skipped / 1 failed: `analytics.spec` Purchase, because that run used port 3100 and the spec's settings refresh is hard-coded to `localhost:3000` (not caused by this change; needs a rerun on port 3000).

### F8 — Admin interface: shell, dashboard, orders, promo codes · size L · depends on F1, F2 · **Status: ✅ Finished (2026-12-06)**
Everything here uses sample data and is labelled "Demo mode".
- Admin shell:
  - `/admin/login` screen (UI only; Phase 1 has no real auth).
  - Sidebar layout, shared `DataTable`, status badges, KPI tiles, charts.
- `/admin/dashboard`:
  - Revenue, orders, pending, completed, cancelled, AOV, best sellers, recent orders, sales trend, low stock, promo performance.
  - Separate figures for gross, discounts, refunds, net, COD collected and COD uncollected.
- `/admin/orders` and `/admin/orders/[id]`:
  - Search and filters, details, status changes, confirm COD, mark collected, cancel, refund, notes, history timeline.
- `/admin/promo-codes`:
  - List, create, edit, duplicate, activate, detail page with analytics, CSV export.
- **Done when:** the client can walk through managing an order and creating a promo code.
- _Verified 2026-12-06:_ Playwright (desktop + mobile, against `next start`) walks login → dashboard (all §12 figures, trend, recent, best sellers, low stock, promo performance, `noindex`) → order search/filter → confirm → process → ship → mark COD collected → note → partial refund (over-refund blocked) → timeline, plus cancel-restores-stock, and promo create (validation keeps input) → duplicate (inactive copy) → deactivate → CSV export. Unit tests cover the transition map, refund limits, COD collect, cancel stock/coupon restore, report definitions, promo form units and CSV escaping. Build, lint, typecheck pass. No chart library (CSS bars); CSV export is a server action because Phase 1 route handlers get their own copy of the in-memory data. Auth/audit deferred to B2/B5 (marked `shortcut:`).

### F9 — Admin interface: catalogue, content, settings · size XL · depends on F8 · **Status: ✅ Finished (2026-12-06)**
All screens use sample data.
- Catalogue:
  - `/admin/products`, `/new` and `/[id]`: details, prices, variants, SKUs, stock, categories and collections, SEO, drag-to-reorder images (local preview only), duplicate, publish.
  - `/admin/inventory`: adjustments and the movement ledger.
  - `/admin/collections`.
- Content:
  - `/admin/lookbook` (lookbooks and campaigns).
  - `/admin/homepage`: section editor whose changes show live on the demo homepage.
  - `/admin/media`.
- Settings and marketing:
  - `/admin/marketing/meta-pixel` and `/google-analytics` (forms only).
  - `/admin/analytics`, `/admin/settings`, and settings for shipping, payments and store.
- **Done when:** every admin route in the brief exists and is navigable.
- _Verified 2026-12-06:_ Playwright (desktop + mobile, against `next start`) clicks through every F9 route from the sidebar and settings index (products, new, detail, inventory, collections, lookbook, homepage, media, analytics, settings + store/shipping/payments, marketing/meta-pixel and google-analytics), then: creates a product with variant, stock, collection and SEO title → it renders in the store with that title → duplicate (zero-stock draft) → its stock shows as a ledger movement; inventory adjustment recorded and negative stock refused; homepage hero edit and hide/show show on `/` (desktop only: one shared hero row); collection created → live at its URL; lookbook created; Meta Pixel and shipping validation then save. Unit tests cover product/section/settings schemas, create/edit ledger corrections, slug/SKU clashes, sold-variant removal refused, duplicate naming, publish guard, ledger floor, cancel → `order_cancel` movement, section moves and store analytics. Full e2e suite 66 passed / 2 skipped / 2 failed — both failures are a **pre-existing** soft 404 (first request for an unknown `/products|collections|lookbook/[slug]` returns 200, later ones 404; reproduced on a pre-F9 build), not an F9 check. Build, lint, typecheck pass. Checkout and order cancel now write the stock ledger too. Uploads are browser previews only; settings are not yet read by the storefront; staff/owner split and audit deferred to B2/B3/B5 (marked `shortcut:`).

### F10 — Client demo release · size S · depends on F3–F9 · **Status: ✅ Finished (2026-12-08)**
- Responsive and accessibility pass (keyboard, contrast, focus), plus English-only checks.
- Playwright smoke tests for the customer journey and the admin journey.
- Deploy to Netlify as a preview site.
- Write `DEMO_GUIDE.md`: what to click, what is sample data, and what Phase 2 will add.
- **Done when:** the client has the link, gives feedback, and approves the design. **This is the Phase 1 → Phase 2 gate.**
- _Progress 2026-12-06:_ accessibility pass: `--color-muted` darkened `#8a8a8a` → `#6b6b6b` (was 3.4:1 on white, below AA; now 5.3:1 on paper, 4.8:1 on stone); skip link, global `:focus-visible`, native `<dialog>` focus handling, `lang="en"` confirmed; keyboard skip-link test added to `e2e/smoke.spec.ts`. `npm run smoke` runs the customer (`checkout.spec`) and admin (`admin.spec`) journeys. The F9 "soft 404" was the documented Cache Components behaviour (first hit on an unknown slug streams the 404 page + `noindex` with status 200), so the two tests now assert that, like `content.spec`. Lint, typecheck, 78 unit tests, build and full e2e (69 passed, 3 skipped, against `next start`) pass. `DEMO_GUIDE.md` written. Grey placeholders replaced by 68 free Unsplash stand-in photos in `public/stock/` (2 per product, plus hero, editorial, collections, lookbooks, About; credits in `CREDITS.json`); admin-created items without uploads still fall back to the placeholder. E2E re-run after: 69 passed, 3 skipped. Deployed (client decision: Vercel first, Netlify later) to https://evo-website-beta.vercel.app; `robots.txt` blocks all crawlers when `VERCEL` is set, `SITE_URL` falls back to the Vercel production domain. Journey tests against it: 7 passed, 2 failed — tracking a new order and admin status changes do not persist, because each serverless function has its own in-memory sample data. Decision: the client demo shows the storefront only (admin not shown), so in-memory limits are accepted; `src/proxy.ts` returns 404 for `/admin/*` when `VERCEL` is set (local admin unaffected; replaced by real auth in B2); tracking uses seeded sample orders, which work on every function (verified 6/6 live). **Still open:** Netlify move, F7's Lighthouse run, client feedback and approval.
- _2026-12-08:_ client gave feedback and approved the design (Phase 1 → Phase 2 gate passed). F7 Lighthouse finished 2026-12-08; the Netlify move is now the B8 production deploy.

Phase 1 scheduling:
- After F2, the storefront track (**F3 → F4 → F5 → F6**, plus F7) can run **in parallel** with the admin track (**F8 → F9**).
- F10 comes last.

---

# PHASE 2 — BACKEND (production)

**Goal:** replace the sample data with Supabase, make orders, payments and analytics real, harden security, and launch.
**Needed from the client before starting:**
- Supabase projects (staging and production) and a Netlify site.
- Pixel and GA4 IDs.
- VAT confirmation, shipping rates and policy texts.
- An SVG or high-resolution logo, and product photography.

### B1 — Database, RLS and storage · size L · **Status: ✅ Finished (2026-12-07)**
- Supabase CLI migrations for every table in §7, with enums and constraints. Drizzle schema pulled from the database.
- RLS on every table and the `is_admin()` helper.
- pgTAP tests for RLS.
- The 4 storage buckets with their policies.
- `seed.sql` generated from the Phase 1 sample data.
- **Done when:** `supabase db reset` is green, the RLS suite passes, and the anonymous key cannot read orders.
- _Verified 2026-12-07 (local stack only; hosted Supabase is set up at launch, B8):_ 3 migrations (`core_schema`, `rls`, `storage`) + generated `seed.sql` (`npm run db:seed:gen` from the Phase 1 mock: 24 products, 40 orders, 24 governorates, opening stock ledger) → `supabase db reset` green. `supabase test db`: 22/22 pgTAP (RLS on every table, no SECURITY DEFINER in `public`, anon blocked from orders/items/coupons/admins/audit/ledger and all writes incl. storage, no drafts or payment/analytics settings for anon, non-admin reads no orders, staff cannot edit `payments`, owner can). Publishable key `GET /rest/v1/orders` → 401 `permission denied`. Advisors: only `multiple_permissive_policies` (perf, expected: public + admin SELECT policies). Drizzle schema pulled to `src/server/db/` (`npm run db:pull`, post-fixed by `scripts/fix-drizzle-pull.mjs` for drizzle-kit citext/tsvector/default bugs). Helpers live in `private` (not API-exposed); public buckets have no SELECT policy (URLs work, listing does not); SVG not allowed in `brand-assets`; `public_settings` view replaced by a row policy (`shortcut:`). Local ports moved to 5542x (another local Supabase project uses 5432x).

### B2 — Admin authentication and authorisation · size M · depends on B1 · **Status: ✅ Finished (2026-12-07)**
- Supabase Auth with public sign-ups disabled.
- `@supabase/ssr` sessions, `requireAdmin(role)` on every admin layout, action and route.
- Owner and staff roles, audit log writes.
- `ADMIN_SETUP.md` covering the first-owner bootstrap.
- **Done when:** anonymous users, non-admins and staff are correctly blocked, with tests.

### B3 — Live catalogue, content and media · size L · depends on B2 · **Status: ✅ Finished (2026-12-07)**
- Switch the `server/data` catalogue and content functions to Drizzle, with tag-based revalidation.
- Admin product, variant, inventory, collection, lookbook, homepage and settings saves are persisted, with audit logs.
- Real uploads to Storage: validation, `media_assets` records, reorder, replace, delete.
- Remove the "Demo mode" banners on the converted screens.
- **Done when:** an admin publishes a product and it appears on the storefront, and the inventory ledger records every change.
- _Progress 2026-12-07:_ `src/server/data/supabase/` (Drizzle) now serves catalogue, content, settings, media and checkout; `index.ts` re-exports it over the mock (admin orders, promo codes, dashboard and analytics stay sample data until B5, marked "Sample data — not live yet"). Storefront reads are one `"use cache"` snapshot tagged `store`; admin saves call `updateTag`; `[slug]` pages await params inside `<Suspense>` so their App Shells survive runtime revalidation. Every stock change goes through `moveStock` (conditional update + ledger row, one transaction); every admin save writes `audit_logs` in its transaction. Uploads go to Storage (magic-byte check, 10 MB, new key per upload, `media_assets` row), with replace (rewrites every reference) and delete (refused while in use); product images reorder in the form. Checkout (decided with the client: cart pricing moves in B3) reads prices and stock from the database; `placeOrder` is a B3 stand-in that B4 hardens. New env: `ORDER_TOKEN_SECRET`, `REVALIDATE_SECRET` (`POST /api/revalidate`). Verified: typecheck, lint (only the 2 generated-schema warnings), 84 unit tests, build, `npm run test:integration` 18/18 (draft hidden → publish → storefront read, corrections/restocks/orders in the ledger, ledger sum = stock for every variant, audit rows, no oversell under 3 concurrent orders, double submit = one order, image sniffing). E2E (`workers: 2`, cleanup in globalSetup/Teardown): best runs 76 passed / 7 skipped; "create a product, see it in the store…" (upload + publish + storefront + ledger) passed in every run. **Still open (why 🟡):** the e2e suite is not reliably green: 1–2 intermittent failures per run under parallel load (most often the inventory test's "Stock updated" notice not appearing in 10 s, although the database shows the movement was written); the two admin order tests are `fixme` until B5.
- _Progress 2026-12-07 (e2e flakes):_ Root cause of the stale-read flakes found and fixed: `placeOrderAction` called `revalidateTag(STORE_TAG, "max")`; under stale-while-revalidate, the next read after an admin `updateTag` / `expire: 0` could serve an *older* store entry (seen: the order confirmation got the build-time tracking config `ga4: null`, failing Purchase on every first run after a build; the homepage editor saw its pre-save hero, then `home.spec` cascaded). Also a production bug (a published change could briefly revert). Now `revalidateTag(STORE_TAG, { expire: 0 })`. Playwright `expect.timeout` 10 s → 20 s (admin action + redirect measured 4–7 s under 2 workers, 0.2 s alone; the result landed just after 10 s): the admin reproduction went from 4/17 failing to 17/17. Checks: typecheck, lint (2 generated-schema warnings), unit 88/88, integration 30/30, build; post-build e2e run green; 6 full runs: 83/83, 1 fail, 83/83, 2 fails, 1 fail, 83/83. Remaining failures were load timeouts under 2 workers (30 s test timeout on admin `goto`/click, analytics `begin_checkout`); decision: `workers: 1`. 3 full runs with 1 worker: 83 passed / 4 skipped each, ~3.8 min (no slower than 2 workers).

### B4 — Guest checkout and COD orders · size L · depends on B3 · **Status: ✅ Finished (2026-12-07)**
- `placeOrder` as one transaction:
  - Variant row locks, prices taken from the database, shipping calculated on the server, coupon lock and redemption.
  - Idempotency via `checkout_token`.
- Confirmation page protected by token, `/track-order` by reference plus phone.
- Postgres rate limits.
- **Done when:** concurrency tests pass (no overselling, no double coupon use), and a duplicate submit creates exactly one order.
- _Verified 2026-12-07:_ `placeOrder` (built as the B3 stand-in) hardened: the coupon row is locked `FOR UPDATE` and re-evaluated inside the transaction with the customer's redemption and order history, before the order row exists. This covers usage limit, per-customer limit and first-order. Stock is decremented in variant-id order, so orders cannot deadlock. A `placed` `order_events` row is written. Rate limits: migration `rate_limit` adds `private.rate_limit_hit` (fixed window, server-only), wired into the checkout actions: orders 5 / 10 min per IP and per phone; promo codes 10 / min per IP (only quotes that carry a code count; over the limit the code is not applied); tracking 10 / min per IP. Client IP comes from `x-nf-client-connection-ip`, then `x-forwarded-for`. `e2e/cleanup.ts` clears `rate_limits`. Confirmation by token and tracking by reference + phone were already in place (e2e asserts both). Checks: typecheck; lint (only the 2 generated-schema warnings); 84 unit; `supabase test db` 22/22; `npm run test:integration` 24/24, including the new `checkout.test.ts`: a single-use code under 3 concurrent orders gives 1 redemption; a per-customer limit holds under a concurrent double submit; 6 concurrent orders with opposite variant order all commit; placed event; rate limit refuses the 6th hit. Oversell and double-submit are covered in `catalog.test.ts`. Build passes. E2E `checkout.spec` passed 4/4 runs; full suite 75 passed / 7 skipped / 1 failed (the B3 admin-catalog flake, which passed on rerun). Known limits: prices are read by the quote just before the transaction (stock and coupon are checked inside it), so a price edited in that gap is not caught; `supabase db reset` was not re-run (migration applied with `migration up`); repeating the e2e checkout journey more than twice per run hits the 5-order limit. Konnect init is B6.

### B5 — Order management, reports, promo and settings back-end · size L · depends on B4 · **Status: ✅ Finished (2026-12-07)**
- Real order transitions: COD confirm and collect, cancel (restores stock and coupon), refunds, notes, history.
- Dashboard KPIs and promo analytics from SQL. CSV export.
- Shipping, payment and store settings persisted.
- **Done when:** dashboard numbers reconcile with SQL fixtures and uncollected COD is excluded from net revenue.
- _Verified 2026-12-07:_ `src/server/data/supabase/orders.ts` replaces the mock for orders, payments, events, dashboard, analytics and promo codes; the "Sample data" banners are gone. Each order action locks the order row and writes its `order_events` row and audit log in one transaction: transitions follow `TRANSITIONS`; cancel puts stock back via `moveStock` (`order_cancel`, variant-id order) and restores the coupon redemption when `restore_on_cancel`; collect COD inserts a succeeded charge and sets `paid`; refunds insert a refund payment, update `refunded_millimes` and `payment_status`, and a full refund restores the coupon when `restore_on_refund`. Refunds are owner-only (action check + form hidden for staff). Promo create/update/duplicate/activate are persisted with audit; used codes cannot be renamed. Dashboard and analytics run the §12 definitions in `services/reports.ts` over database rows (`shortcut:` loads all orders; move to SQL aggregates past ~10k orders); promo stats are SQL. Promo CSV export reads live data. Settings were already persisted in B3. `seed.sql` now has succeeded charges/refunds for paid/refunded sample orders (backfilled into the local DB without a reset). Checks: typecheck; lint (only the 2 generated-schema warnings); 84 unit; `supabase test db` 22/22; `npm run test:integration` 29/29 (now `--no-file-parallelism`), including the new `orders.test.ts`: every dashboard figure equals an SQL aggregate over the same rows; a new COD order adds to COD uncollected but not net until collected; full workflow with payments, events and audit; cancel restores stock and coupon; duplicate/rename rules. Build passes. Full e2e (against `next start`): 80 passed / 3 skipped / 0 failed, with the two admin order tests re-enabled. `e2e/cleanup.ts` no longer re-adds stock for cancelled e2e orders and removes `E2E…` promo codes. Not done: an orders CSV export (only the promo export exists).

### B6 — Konnect online payments · size M · depends on B4 · **Status: ⛔ Dropped (2026-12-07)**
> **Decision 2026-12-07:** the client wants **no online payment** — cash on delivery is the only payment method. B6 will not be finished.
>
> **Konnect code removed 2026-12-07:**
> - **Deleted:** `src/server/payments/` (Konnect API client), `src/server/data/supabase/payments.ts`, the webhook route `src/app/api/payments/`, `tests/integration/konnect.test.ts`, and the admin **Settings → Payments** page (it only switched COD/Konnect on or off; with one method left, turning it off would block every order).
> - **App:** checkout shows one "Cash on delivery" option and the server accepts only `cod` (`z.literal("cod")`); the confirmation page lost the pay-by-card, retry and "cancelled because unpaid" states; the admin Orders payment-method filter and the Analytics "Sales by payment method" table are gone (one value only). FAQ, policies, footer and `DEMO_GUIDE.md` no longer mention card payment; `KONNECT_*` removed from `.env.example`.
> - **Database:** migration `20261207200000_drop_konnect.sql` unschedules and drops the unpaid-order expiry job and function, drops `webhook_events` and `orders.payment_expires_at`, deletes the `payments` settings key, and narrows the `payment_method` enum to `cod`. The hourly rate-limit purge stays. The 10 sample Konnect orders became COD; in the local DB 4 not-yet-delivered ones were set back to unpaid (no reset, admin logins kept). `supabase/seed.sql` and `src/server/db/schema.ts` regenerated.
> - **Tests changed:** a unit report test now expects double the COD-collected figure (its sample card order is COD); role tests (e2e + integration) and `rls.test.sql` use Shipping / `analytics.meta` as the owner-only example instead of Payments.
> - **Checks:** typecheck; lint (only the 2 generated-schema warnings); 84/84 unit; `supabase test db` 22/22; integration 29/29; build passes. Full e2e first run: 77 passed / 3 skipped / 3 failed — 2 were a test still looking for the Payments settings link (fixed), 1 was mobile checkout hitting the 5-orders-per-10-min rate limit (known flake). Re-run of those two files: 16 passed / 1 skipped. The full e2e suite was not re-run after the fix.
>
> The text below and §15 are kept as history.
- Provider interface, Konnect init, webhook verified by re-fetching the payment, idempotency table, success and fail return handling.
- pg_cron job that expires unpaid orders.
- COD keeps working when Konnect is not configured.
- **Done when:** sandbox payments work for success, fail and cancel, and a duplicate webhook is processed only once.
- _Progress 2026-12-07:_ Konnect API checked against docs.konnect.network (init-payment, get payment, webhook, environments). Two differences from §15: `payment.status` is only `completed` or `pending` (pending = failed, cancelled or not tried yet; no failed/cancelled status), and `successUrl`/`failUrl` are deprecated: with a non-silent webhook Konnect sends the customer's browser to the webhook URL. So `GET /api/payments/konnect/webhook?payment_ref=` does both jobs: it settles the payment from Konnect's API (the request is never trusted), then 303-redirects to the confirmation page. Built: `src/server/payments/konnect.ts` (init, get; non-ObjectId refs rejected without an API call); `src/server/data/supabase/payments.ts` (`paymentOptions`, `startKonnectPayment` reuses a still-valid pay URL, `settleKonnectPayment`, `switchToCod`). The webhook dedupes on `webhook_events (konnect, ref:outcome)`, checks order reference, amount and TND, and a payment row leaves non-succeeded once. Money received is always recorded, even after expiry or a switch to COD, with a warning event for the admin. `placeOrder` takes Konnect orders: stock is reserved, `payment_status=pending`, `payment_expires_at` = lifespan 30 min + 5 min grace. If init fails, the order stays recorded without a pay URL. The confirmation page shows paid / unpaid / expired, with "Pay by card" (retry) and "Pay cash on delivery instead" buttons. Checkout shows the card option only when the 3 env vars are set AND the admin switch is on. Migration `konnect_expiry`: `private.expire_unpaid_konnect_orders()` (cancels, gives stock back as `payment_expired` in variant-id order, restores the coupon when `restore_on_cancel`, marks payments `expired`) scheduled by pg_cron every 5 min, plus an hourly `rate_limits` purge. Checks: typecheck; lint (only the 2 generated-schema warnings); 84 unit; `supabase test db` 22/22; `npm run test:integration` 40/40, including the new `konnect.test.ts` (11, Konnect API mocked): init + reservation, duplicate submit → one payment, init failure → retry, completed ×3 concurrent → processed once, failed then retried → paid, forged ref → no API call, wrong amount refused, switch to COD + late payment, expiry restores stock and coupon and is idempotent, cron schedule, COD-only when unconfigured. Build passes. Full e2e: 76 passed / 3 skipped / 4 failed. The 4 (homepage ×3 and mobile checkout) passed on re-run; the mobile checkout failure was the 5-orders-per-IP rate limit. Not built: a separate `PaymentProvider` interface (COD needs no provider calls; add one if a second gateway comes). **Still open (why 🟡):** no Konnect sandbox account yet (`KONNECT_*` empty), so success, fail and cancel have not been run against the real sandbox. Konnect cannot call a localhost webhook server-to-server, but the browser redirect works locally.

### B7 — Analytics and consent · size M · depends on B4 (can start alongside B5) · **Status: 🟡 In progress**
- Consent service and banner wired to real consent categories.
- Analytics dispatcher plus Meta Pixel and GA4 providers, with config read from admin settings.
- Purchase event fired once using server-verified data.
- COD event policy documented in `ANALYTICS_POLICY.md`.
- Optional GA4 Measurement Protocol `refund` event.
- **Done when:** nothing is tracked before consent, Purchase fires exactly once (a reload does not re-fire it), and Pixel and GA4 debug views receive the events.
- _Progress 2026-12-07:_ `src/lib/analytics.ts` holds consent (`evo_consent=1.<a>.<m>` cookie, 6 months, version bump re-asks; withdrawing reloads the page), typed events → GA4 / Meta mapping (params built field by field: no PII path; millimes → TND decimals) and the dispatcher (GA4 only with analytics consent, Pixel only with marketing; events before consent are dropped; never throws). The banner has Decline / Accept all and a "Choose" option for analytics and marketing separately; the footer has "Cookie settings". The store layout reads Pixel / GA4 IDs from `store_settings` through a cached `getTrackingConfig()` (admin saves now refresh the store tag). Events: page_view, view_item, add_to_cart, begin_checkout (from the server-priced quote), search, purchase. Purchase: the confirmation page offers it only with consent for an enabled provider; the browser then calls `claimPurchaseAction` (order token required), which sets `orders.purchase_tracked_at` atomically and returns true once, and fires only then (claiming from the client, not during render, because the order action's `revalidateTag` can re-render the page and drop the event). `eventID`/`transaction_id` = reference. `ANALYTICS_POLICY.md` documents the COD policy (Purchase at placement, "order placed (COD, not collected)", cancellations not reported). Admin Meta Pixel / Google Analytics pages show "last events dispatched by this browser"; `?evo_debug=1` logs to the console and sets GA4 `debug_mode`. Checks: typecheck; lint (only the 2 generated-schema warnings); unit 88/88 (new `analytics.test.ts`: consent parsing, GA4/Meta mapping, unknown keys never sent); integration 30/30 (new: 3 concurrent claims → exactly one); build passes; new `e2e/analytics.spec.ts` (provider scripts stubbed; own client IP header): no tracker request and no event before consent, after "Accept all" both scripts load once and the funnel is tracked, Purchase fires once with `eventID` = reference and no customer data, a reload and a fresh session with the link do not re-fire it. Full e2e: 80 passed / 4 skipped / 1 failed (mobile checkout hit the 5-orders-per-10-min limit, the known flake; passed on rerun 4/4). Not built: GA4 Measurement Protocol `refund` (optional), Meta CAPI, the other §13 events (view_item_list, select_item, remove_from_cart, view_cart, add_shipping_info, add_payment_info, Lead). **Still open (why 🟡):** no real Pixel ID or GA4 property yet, so "Pixel and GA4 debug views receive the events" has not been checked.

### B8 — Hardening, tests and production launch · size M · depends on all · **Status: 🟡 In progress**
- Security review: CSP and headers, rate-limit audit, upload checks.
- Full Vitest, pgTAP and Playwright suites in CI.
- Core Web Vitals pass.
- Supabase production setup with PITR backups, Netlify production deploy and domain.
- `DEPLOYMENT.md` and `DATABASE_SETUP.md`.
- **Done when:** all test suites are green and a real COD order on production shows correctly in the admin.
- _Progress 2026-12-07:_ Security: `next.config.ts` `headers()` sends CSP (no nonces: Cache Components shells cannot carry them, so `'unsafe-inline'` scripts; only GA4, Meta Pixel and the Supabase origin allowed; `frame-ancestors 'none'`, `object-src 'none'`, `form-action 'self'`; `upgrade-insecure-requests` only when `NEXT_PUBLIC_SITE_URL` is https), HSTS, `X-Frame-Options: DENY`, `nosniff`, `Referrer-Policy`, `Permissions-Policy`; `X-Powered-By` off. Rate-limit audit: order, promo and tracking were limited; admin sign-in was not (Supabase only sees the server's IP), so it now allows 10 per 10 min per IP and per email (`src/server/client-ip.ts` shared). Upload checks reviewed: admin-only, magic-byte sniffing (JPEG/PNG/WebP/AVIF, no SVG), 10 MB, server-chosen key and content type; the global 11 MB Server Action body limit is kept (public actions are zod-capped and rate-limited). Every admin action file calls `requireAdmin`. CI: `.github/workflows/ci.yml` runs lint, typecheck, unit, `supabase test db`, integration, build and e2e against `next start` on a fresh local stack (not yet run on GitHub: no remote). Docs: `DEPLOYMENT.md`, `DATABASE_SETUP.md`. Fixed: `e2e/cleanup.ts` and `analytics.spec` deleted the `analytics.*` settings rows, which broke pgTAP test 22 after any e2e run; they now reset them to seed values. `checkout.spec` and `admin-auth.spec` use their own client IPs (the shared IP tripped the 5-orders limit). New e2e: 11th sign-in is refused. Checks: lint (2 generated-schema warnings), typecheck, unit 88/88, integration 30/30, pgTAP 22/22 (also after e2e), build, headers verified on `next start`. **Still open (why 🟡):** e2e is not reliably green: best full run 82 passed / 4 skipped / 1 failed; failures are timing flakes under 2 workers that pass alone (analytics Purchase not seen within 10 s, inventory "Stock updated", admin order manage); CI not run on GitHub; Core Web Vitals / Lighthouse; production Supabase (PITR), Netlify deploy and domain, and the real COD order on production (deploy is last).
- _Progress 2026-12-07 (e2e flakes):_ Root cause of the stale-read flakes found and fixed: `placeOrderAction` called `revalidateTag(STORE_TAG, "max")`; under stale-while-revalidate, the next read after an admin `updateTag` / `expire: 0` could serve an *older* store entry (seen: the order confirmation got the build-time tracking config `ga4: null`, failing Purchase on every first run after a build; the homepage editor saw its pre-save hero, then `home.spec` cascaded). Also a production bug (a published change could briefly revert). Now `revalidateTag(STORE_TAG, { expire: 0 })`. Playwright `expect.timeout` 10 s → 20 s (admin action + redirect measured 4–7 s under 2 workers, 0.2 s alone; the result landed just after 10 s): the admin reproduction went from 4/17 failing to 17/17. Checks: typecheck, lint (2 generated-schema warnings), unit 88/88, integration 30/30, build; post-build e2e run green; 6 full runs: 83/83, 1 fail, 83/83, 2 fails, 1 fail, 83/83. Remaining failures were load timeouts under 2 workers (30 s test timeout on admin `goto`/click, analytics `begin_checkout`); decision: `workers: 1`. 3 full runs with 1 worker: 83 passed / 4 skipped each, ~3.8 min (no slower than 2 workers).
- _Progress 2026-12-08 (hosted Supabase):_ Project `evo database` (ref `fpllbmjcnkrjfpdeklhl`, eu-west-2 London, free tier, so no PITR yet) linked; `supabase db push` applied all 6 migrations, no seed. Verified on the hosted DB: 30 public tables, all with RLS; `purge-rate-limits` cron job present; 4 public buckets; publishable key `GET /rest/v1/orders` → 401 permission denied. **Still open:** turn off sign-ups in the dashboard; advisors; PITR (Pro plan); Netlify (deploy last, free tier). Done the same day: owner login created (`admin:create`) after migration `service_role_grants` (new hosted projects no longer auto-grant `public` tables to `service_role`); verified: password sign-in → own `admin_users` row reads `owner`; pgTAP 22/22 locally. Migration `reference_data` moves shipping zones/method/rates, the 24 governorates and the `tax` setting (VAT 19%) out of `seed.sql` (generator updated; same UUIDs) so production has them; verified on hosted: 3 zones (4/11/9 governorates, 7/8/9 TND, free over 250), tax 1900 bps, anon can read governorates; locally pgTAP 22/22, integration 30/30. `supabase db reset` not re-run (would wipe local admin logins).
- _Progress 2026-12-08 (Netlify):_ Site `evo-store-tn` created (https://evo-store-tn.netlify.app, team mehdiai754), repo linked locally (`.netlify` git-ignored). Env vars set: public ones for all contexts; `SUPABASE_SECRET_KEY`, `DATABASE_URL` (transaction pooler 6543, connection verified: 24 governorates), `ORDER_TOKEN_SECRET`, `REVALIDATE_SECRET` as secrets for production / deploy-preview / branch-deploy (new random secrets, not the local ones). A local `netlify deploy --build` cannot work: the CLI masks secret values in local builds, so the build must run on Netlify via Git CD from `main`. **Still open:** merge `phase-2-backend` → `main`, link the GitHub repo in Netlify, first production build; Supabase sign-ups off and Auth site URL; launch check in `DEPLOYMENT.md`.
- _Progress 2026-12-08 (live build):_ Netlify blocked builds from `madiix7/evo-website-` ("unrecognized Git contributor": free plan, private repo, author not a team member), so the code moved to `mehdiai754-ctrl/evo-website-` (git remote `mehdi`, commits now authored as `mehdiai754@gmail.com`) and a new Netlify project **`evowebsite`** (https://evowebsite.netlify.app) replaced `evo-store-tn`; same 7 env vars set again (new random token secrets). Fix: on an empty catalogue `generateStaticParams` returned nothing, which Cache Components rejects; collections / products / lookbook now return a placeholder slug `_` that 404s (build verified against the empty hosted DB; unit 88/88). Local CLI deploys are not possible (secrets masked; `netlify build --offline` fails bundling the proxy edge function on Windows). Demo content copied to production from `seed.sql` in one transaction (24 products, 187 variants, 86 images, 5 collections, 2 lookbooks, 8 homepage sections, store settings; no orders, coupons, payments or stock history); rebuilt; home, shop, product and lookbook render in the browser. **Still open:** visitor access is still Netlify team-login ("Private"); Supabase sign-ups off and Auth site URL; real COD order on production; CI on GitHub; Lighthouse; replace demo products and the placeholder store contact details with real ones.
- _Progress 2026-12-09 (security audit fixes):_ Fixes for the six leads of the source-only audit (~/security-audit-skill/evo-website/run-1): (1) `e2e/cleanup.ts` `assertLocalStack()` (also in `auth.setup.ts`) parses the hostnames of both `DATABASE_URL` and `NEXT_PUBLIC_SUPABASE_URL`, so the committed test logins can never be created on a hosted project; (2) migration `settings_staff_allowlist`: staff may write only the `store` and `announcement` settings (was: anything but payments/analytics, incl. `tax`), and `includedTax` rejects a VAT rate outside 0–10000 bps; (3) the order token leaves the address bar (moved to a cookie scoped to that confirmation page, so reload still works) before GA4/Meta can read the URL; (4) `clientIp()` no longer falls back to `x-forwarded-for` (client-controlled); (5) the per-email sign-in limit is gone (anyone could lock an admin out); per-IP stays; (6) cart quotes no longer look up the phone's order/redemption history (checked at placement only). Also: every admin page data function calls `requireAdmin()` (the layout gate does not stop a page segment rendering); a product form opened before a sale applies only the admin's stock change (`stockLoaded`). Checks: typecheck; lint on src/e2e/tests/scripts (2 known warnings); unit 88/88; pgTAP 23/23 (new: staff cannot edit tax); integration 31/31 (new: stale product form); build; e2e setup passes alone (its timeout raised to 120 s: three `create-admin` processes at ~5 s each). **Not run:** the full e2e suite (stopped by the system for low memory). Still to do on hosted: `supabase db push` for the new migration; check Auth users for `*@evo.test`.

### B9 — Find my size (virtual fitting room and size recommender) · size L · depends on B3, B4, B7 · **Status: 🟡 In progress**
Goal: fewer "order two sizes, return one". On the product page, "Find my size" opens a 4-step flow (avatar base, height and weight, build, optional measurements) that renders a grey mannequin wearing the garment and recommends one size, which goes into the existing cart. Body data stays in the browser.
- **Stage 1:** fit-chart schema on `size_guides` (category, fit, stretch, garment measurements per size; Zod), a pure size engine (`src/lib/fit/`) with unit tests, ease ranges and body-estimate formulas in config, and an admin editor for fit charts.
- **Stage 2:** bottom-sheet / dialog modal and the 4-step flow (English strings kept in one file, like the rest of the store).
- **Stage 3:** result screen, `AvatarRenderer` interface + `SpriteRenderer` (placeholder WebP sprites + naming spec), add to cart with a `fitRecommended` flag.
- **Stage 4:** analytics events (no measurements), the order-item tag for comparing returns, accessibility pass, one e2e test from open to add to cart.
- Phase 2 renderer (react-three-fiber, CC0 MPFB / Apache-2.0 Anny meshes, lazy-loaded) only after approval. No SMPL / SMPL-X.
- **Done when:** the feature shows only on products whose fit chart covers every variant size; the engine unit tests and the e2e test pass; nothing about the body leaves the browser (no network request carries measurements); events and the order tag carry no measurements; the normal size selector works when the feature fails; typecheck, lint, unit and build pass.
- _Progress 2026-12-09 (stage 1):_ `src/lib/fit/config.ts` (measures, categories tee/shirt/hoodie/jacket/pants/shorts, fits, stretch; ease ranges, tolerances, stretch allowance, body-estimate formulas and build shifts, all marked placeholder), `chart.ts` (Zod `fitChartSchema`: every size must have the category's measurements; `chartForSizes` returns null unless the chart covers every size sold; `parseFitChart` treats invalid JSON as no chart), `engine.ts` (pure: `estimateBody`, `recommend` → per-size verdict too_small / runs_small / fits ("Also fits": inside the intended ease, not the best) / recommended / runs_large / too_big, per-measure ease and target, one recommended size or null when nothing fits, confidence high/medium/low by estimated critical measures). Migration `size_guide_fit_chart` adds nullable `size_guides.fit_chart jsonb` (applied locally with `supabase migration up`; **not yet on hosted**). Admin: **Size guides** page (sizes sold per guide, On / No fit chart / Sizes missing / Invalid chart) and a per-guide grid editor (cm, columns follow the garment type, per-cell errors, remove chart), audited as `size_guide.fit_chart`. Seed: the two demo guides carry PLACEHOLDER fit charts (shoulders and hips invented). Checks: typecheck; lint (2 known generated-schema warnings); unit 102/102 (new `fit-engine.test.ts`, 14); integration 32/32 (new: save, read back, remove, audit, invalid stored chart flagged); e2e `admin-catalog` fit-chart editor test (desktop) passes; build passes.
- _Progress 2026-12-09 (stage 2):_ Product page: an outlined full-width **Find my size** button under the size selector with a one-line note, shown only when `chartForSizes` covers every active variant size (computed on the server; the cap has none). `Sheet` gained `side="bottom"` (85dvh bottom sheet with a drag-to-close handle under lg, centred dialog from lg, page scroll locked), plus `header` / `footer` / `onOpen` / `onClose` slots; existing sheets unchanged. `src/components/store/fit/`: `fit-finder.tsx` (entry, header with back / title / close, footer with lock + privacy line + Delete my data), `flow.tsx` (loaded on first open via `next/dynamic`): numbered 4-step progress with checks; 1 Man / Woman rows (advance on pick); 2 height 140–220 / weight 40–150 sliders with typed values (applied on blur / Enter, out-of-range shows an error); 3 build cards (radio group, Balanced default); 4 optional measurements prefilled from `estimateBody`, cm/in toggle, per-field validation with focus to the first error, "Generate with these measurements" (only typed values count as measured) and "Generate without them" (estimates only). Focus moves to each step heading. `avatar-figure.tsx`: live SVG grey mannequin from the estimated body (placeholder preview). `profile.ts`: answers in localStorage `evo.fit` (try/catch, values range-checked on load), deleted by Delete my data. `i18n.ts`: the feature's strings in one place (English only, decided 2026-12-10; the French version was removed). Interim result (stage 3 replaces it): recommended size + confidence, "Select L" picks the size on the page and closes. Checks: typecheck; lint (2 known warnings); unit 102/102; build; product + shell e2e 16 passed / 1 skipped (desktop + mobile; Sheet change regression check); scripted walk at 380 px and 1280 px: no console errors, **no network request while entering measurements**, profile saved and reloaded, inches convert, invalid waist flagged and focused, Esc closes and releases the scroll lock, Delete my data clears storage and returns to step 1; no button on `logo-cap`.

Phase 2 scheduling:
- **B1 → B2 → B3 → B4** run in sequence.
- After B4, **B5, B6 and B7 can run in parallel**.
- B8 comes last.

---

# TECHNICAL REFERENCE
The sections below are the detailed architecture used by both phases. Phase 1 builds the UI and pure logic described here. Phase 2 builds the database, security, payment and analytics parts.

## 1. Repository audit

| Finding | Detail |
|---|---|
| Project folder | `C:\Users\asus\Desktop\evo website` |
| Contents | **One file only**: `WhatsApp Image 2026-12-05 at 12.30.40 AM.jpeg` (19 KB) |
| Git | Not a git repository |
| Existing code / framework / deps | None. This is a greenfield build |
| Product images, fonts | None supplied |
| Reference video | **Not present** in the folder. No analysis is possible |

**Technical risks from the audit**
1. No product photography → the storefront must ship with seed or placeholder content until real imagery exists. Editorial design depends heavily on photography.
2. The logo is a low-resolution WhatsApp-compressed JPEG on a white background (see §2).
3. No reference video → the art direction relies on the written brief plus the logo's character.

## 2. Brand logo discovery report

- **Asset:** `WhatsApp Image 2026-12-05 at 12.30.40 AM.jpeg`, a portrait canvas (~590×1280), mostly white, with the logo centred.
- **Mark:** the black wordmark "evo" inside a horizontal oval. It has a distressed/grunge texture, small spray specks, two four-point sparkle stars (top-right, bottom-left) and a long pointed "V" that breaks out of the oval. Monochrome black on white.
- **Character:** Y2K / streetwear / underground, not classic quiet-luxury. **Design implication:** use "editorial minimalism with a streetwear edge". That means a strict monochrome system, generous whitespace and large imagery, which lets the grunge mark carry the attitude. It does not mean soft beige luxury.
- **Problems (blocking for production quality, not for development):**
  - It is JPEG-compressed and low-resolution, so it will blur on retina headers and in the OG image.
  - It has an opaque white background, so it cannot sit on dark or photographic hero sections.
- **Action:** request an **SVG or a high-resolution transparent PNG** from the brand owner. Until then, use the supplied file **as-is**: crop only the whitespace (cropping is not altering the mark) and place it only on white backgrounds. No redrawing, recolouring, background removal or vectorising without explicit permission.
- Store it in the repo as `public/brand/evo-logo-original.jpeg` (untouched) and in the `brand-assets` bucket.

## 3. Reference video analysis
Not accessible. No video exists in the project folder. If it is supplied later, use it to set the motion language: hero pacing, transition style and typography scale. Until then the motion principles in §Design system apply.

---

## 4. System architecture

```
Browser (Next.js RSC pages + small client islands: cart, variant picker, consent, analytics)
   │  publishable key only (Auth session for admins; no table writes)
   ▼
Netlify (Next.js App Router via Netlify's OpenNext adapter)  [VERIFY Next major supported]
   ├─ Server Components  → catalogue/content reads (cached, tag-revalidated)
   ├─ Server Actions     → checkout, promo validation, all admin mutations
   ├─ Route Handlers     → /api/track, sitemap, robots
   └─ Netlify Image CDN  → next/image optimisation of Supabase public URLs
   ▼
Supabase
   ├─ Postgres (single source of truth) — RLS on every table, plpgsql for atomic ops, pg_cron
   ├─ Auth (admins only, public sign-ups DISABLED)
   └─ Storage (public buckets for published imagery, admin-only writes)
External: Meta Pixel, GA4 (+ optional GA4 Measurement Protocol, optional Meta CAPI)
```

### Key decisions

| Decision | Recommendation | Why | Alternative / risk |
|---|---|---|---|
| Framework | Latest stable **Next.js App Router** (16.x expected) + React 19 + TS strict + **Tailwind v4** | Required stack. RSC keeps the storefront light | **[VERIFY]** Netlify adapter support for that Next major before scaffolding. Otherwise pin the newest supported major |
| Animation | `motion` package (Framer Motion's current name, `motion/react`) | Required. Used only in client islands | Keep motion out of RSC pages to protect performance |
| DB access | **Drizzle ORM over `DATABASE_URL`** (Supavisor transaction pooler, `prepare: false`) for all server reads and writes. Use **supabase-js only for Auth and Storage** | One typed data path. Real SQL transactions with `SELECT … FOR UPDATE` for checkout | Using supabase-js/PostgREST for everything gives no multi-statement transactions from the app. Risk: pooled connections in serverless → use the transaction pooler and max 1 connection per function |
| Migrations | **Supabase CLI SQL migrations** (`supabase/migrations`) as the single source of truth. Drizzle schema via `drizzle-kit pull`, committed | RLS policies, plpgsql functions, storage buckets, pg_cron and seed all live natively in SQL, and `supabase start` gives a local stack for tests | Drizzle-generated migrations would need custom SQL for RLS anyway, so there would be two tools for one job |
| Atomic commerce ops | One DB transaction in `orders.service.ts` (Drizzle `db.transaction`) that locks variants and the coupon `FOR UPDATE` in a deterministic order | Prevents overselling, double redemption and deadlocks | A plpgsql `place_order()` RPC is equally valid. Choose it if the TS transaction proves awkward |
| Money | `integer` millimes everywhere (1 TND = 1000 millimes), with `CHECK (>= 0)` | Spec. No floats | Format only at the edge: `formatTND(m)` → "89.000 TND" (`en` locale, 3 decimals) |
| Cart | **Client-side cart** (localStorage, React context). The server re-prices on every checkout step | No customer accounts means a server cart adds nothing. The spec only says to "consider" cart tables | **Skipped:** `carts`/`cart_items` tables. Add them only if abandoned-cart recovery is ever wanted |
| Inventory location | Single warehouse → `stock_on_hand` **column on `product_variants`** plus an append-only `inventory_movements` ledger | Simpler, and locking happens on one row | Split into an `inventory` table only if multi-location arrives |
| Campaigns vs lookbooks | **One `lookbooks` table with `kind` (`lookbook`/`campaign`/`editorial`)** | Identical shape: images, copy, linked products, publish state | Separate tables would duplicate the CRUD |
| Rate limiting | Postgres fixed-window function `rate_limit_hit(key, limit, window)` | No Redis on Netlify. One DB call | **[VERIFY]** Netlify's built-in function rate-limit config. Use it as an extra layer if it is on the plan tier |
| Background jobs | **pg_cron** in Supabase: purge old rate-limit rows | Runs in the DB, no extra infrastructure | Netlify Scheduled Functions as a fallback |
| Caching | RSC data cached with tags (`product:{id}`, `collection:{slug}`, `home`). Admin mutations call `revalidateTag` | Fast storefront, instant admin edits | **[VERIFY]** tag revalidation on Netlify (supported by the OpenNext adapter) |
| VAT | Prices are **VAT-inclusive** (Tunisian retail norm). `store_settings.tax.vat_rate_bps` (default 1900) is used to derive the included-tax figure for reports and the GA4 `tax` field | No tax added at checkout | Assumption: confirm the VAT rate and registration with the business |

---

## 5. Folder structure

```
evo-website/
├─ public/brand/evo-logo-original.jpeg        # untouched supplied logo
├─ src/
│  ├─ app/
│  │  ├─ (store)/                             # storefront layout: announcement, header, footer, consent
│  │  │  ├─ page.tsx                          # homepage (renders homepage_sections)
│  │  │  ├─ shop/page.tsx
│  │  │  ├─ collections/[slug]/page.tsx
│  │  │  ├─ products/[slug]/page.tsx
│  │  │  ├─ lookbook/page.tsx, lookbook/[slug]/page.tsx
│  │  │  ├─ search/page.tsx
│  │  │  ├─ cart/page.tsx
│  │  │  ├─ checkout/page.tsx
│  │  │  ├─ order-confirmation/[reference]/page.tsx
│  │  │  ├─ track-order/page.tsx
│  │  │  ├─ about/ contact/ faq/ policies/{shipping,returns,privacy,terms}/
│  │  ├─ admin/
│  │  │  ├─ login/page.tsx                    # outside the protected layout
│  │  │  └─ (protected)/layout.tsx            # requireAdmin() + sidebar shell
│  │  │     ├─ dashboard/ products/ products/new/ products/[id]/ collections/
│  │  │     ├─ inventory/ orders/ orders/[id]/ lookbook/ homepage/ promo-codes/
│  │  │     ├─ promo-codes/[id]/ marketing/meta-pixel/ marketing/google-analytics/
│  │  │     ├─ analytics/ media/ settings/ settings/{shipping,payments,store}/
│  │  ├─ api/
│  │  │  └─ admin/promo-codes/[id]/export/route.ts   # CSV
│  │  ├─ sitemap.ts, robots.ts, layout.tsx (lang="en"), not-found.tsx, error.tsx
│  ├─ components/
│  │  ├─ ui/            # Button, Input, Select, Sheet, Dialog, Accordion, Price, Badge…
│  │  ├─ store/         # Header, ProductCard, ProductGallery, VariantPicker, SizeGuide, CartDrawer…
│  │  ├─ sections/      # one component per homepage_sections.type
│  │  └─ admin/         # DataTable, FormField, ImageUploader (sortable), StatusBadge, KpiTile, Chart
│  ├─ server/
│  │  ├─ data/          # the ONLY data access layer used by pages (mock/ in Phase 1, Supabase in Phase 2)
│  │  ├─ db/            # client.ts (drizzle), schema.ts (pulled), queries/*
│  │  ├─ auth/          # supabase-server.ts, require-admin.ts
│  │  ├─ services/      # catalog, cart-pricing, shipping, promo, orders, inventory, payments, reports, media, settings, audit
│  │  └─ rate-limit.ts
│  ├─ lib/
│  │  ├─ money.ts       # millimes math + formatTND
│  │  ├─ phone.ts       # Tunisian phone normalise/validate
│  │  ├─ validation/    # zod schemas shared by client + server
│  │  └─ analytics/
│  │     ├─ analytics.types.ts, analytics.events.ts, analytics.service.ts, analytics.dispatcher.ts
│  │     ├─ providers/meta-pixel.provider.ts, providers/ga4.provider.ts
│  │     └─ consent/consent.service.ts
│  └─ proxy.ts (or middleware.ts)            # refresh admin session cookie, redirect /admin → login
├─ supabase/
│  ├─ config.toml
│  ├─ migrations/      # 0001_core.sql … (tables, RLS, functions, buckets, cron)
│  ├─ seed.sql         # 24 governorates, zones, rates, demo catalogue
│  └─ tests/           # pgTAP RLS tests
├─ tests/unit/ tests/integration/ e2e/
├─ netlify.toml, .env.example, drizzle.config.ts, vitest.config.ts, playwright.config.ts
└─ DEPLOYMENT.md, DATABASE_SETUP.md, ADMIN_SETUP.md, ANALYTICS_POLICY.md
```

---

## 6. Database ER diagram

```mermaid
erDiagram
  auth_users ||--o| admin_users : "is"
  admin_users ||--o{ audit_logs : writes
  categories ||--o{ categories : parent
  products ||--o{ product_categories : ""
  categories ||--o{ product_categories : ""
  products ||--o{ product_variants : has
  products ||--o{ product_images : has
  size_guides ||--o{ products : used_by
  collections ||--o{ collection_products : ""
  products ||--o{ collection_products : ""
  product_variants ||--o{ inventory_movements : ledger
  orders ||--o{ inventory_movements : causes
  orders ||--o{ order_items : contains
  product_variants ||--o{ order_items : "snapshot of"
  orders ||--o{ payments : has
  orders ||--o{ order_events : history
  orders ||--o| coupon_redemptions : uses
  coupons ||--o{ coupon_redemptions : ""
  coupons ||--o{ coupon_products : ""
  coupons ||--o{ coupon_collections : ""
  shipping_zones ||--o{ governorates : contains
  shipping_zones ||--o{ shipping_rates : ""
  shipping_methods ||--o{ shipping_rates : ""
  governorates ||--o{ orders : "delivers to"
  shipping_methods ||--o{ orders : ""
  lookbooks ||--o{ lookbook_images : has
  lookbooks ||--o{ lookbook_products : links
  products ||--o{ lookbook_products : ""
  homepage_sections }o--|| store_settings : "independent"
  media_assets }o--|| admin_users : uploaded_by
  webhook_events }o--|| payments : "dedupes"
```

## 7. Table specifications

Conventions: `id uuid pk default gen_random_uuid()`, `created_at/updated_at timestamptz` (updated via trigger), money as `integer` millimes `CHECK >= 0`, statuses as Postgres **enums**, `citext` for codes and slugs, RLS enabled on **every** table.

**Administration**
- `admin_users` — `user_id uuid pk → auth.users ON DELETE CASCADE`, `role admin_role ('owner','staff')`, `display_name`, `active bool`.
- `audit_logs` — `actor_id → admin_users`, `action text`, `entity_type text`, `entity_id uuid`, `before jsonb`, `after jsonb`, `created_at`. Index `(entity_type, entity_id)`. Insert-only (no update/delete policy).

**Catalogue**
- `categories` — `slug citext unique`, `name`, `parent_id → categories ON DELETE SET NULL`, `position`.
- `products` — `slug citext unique`, `name`, `description` (sanitised markdown), `fabric`, `care`, `specs jsonb` (label/value list), `shipping_note`, `price_millimes`, `sale_price_millimes null CHECK (sale < price)`, `status product_status ('draft','published','archived')`, `size_guide_id → size_guides ON DELETE SET NULL`, `seo_title`, `seo_description`, `published_at`, `search tsvector GENERATED` (name+description) with a GIN index, plus a `pg_trgm` index on name for suggestions.
- `product_variants` — `product_id → products ON DELETE CASCADE`, `sku citext unique`, `color_name`, `color_hex`, `size`, `position`, `stock_on_hand int CHECK >= 0`, `low_stock_threshold int default 3`, `active bool`. `UNIQUE(product_id, color_name, size)`.
- `product_images` — `product_id → products CASCADE`, `storage_path`, `alt`, `color_name null` (images per colour), `position`, `width`, `height`. Index `(product_id, position)`.
- `product_categories(product_id, category_id)` composite PK.
- `size_guides` — `name`, `table jsonb` (columns/rows), `notes`.
- `collections` — `slug unique`, `name`, `description`, `image_path`, `status`, `position`, SEO fields.
- `collection_products(collection_id, product_id, position)` composite PK.
- **Deletion policy:** products with order history are **archived, not deleted** (`order_items.variant_id ON DELETE SET NULL` with a full snapshot, so a hard delete is still safe for drafts).

**Inventory**
- `inventory_movements` — `variant_id → product_variants CASCADE`, `delta int`, `stock_after int`, `reason movement_reason ('order','order_cancel','restock','adjustment','return','correction','payment_expired')`, `order_id null → orders`, `actor_id null`, `note`. Append-only. All stock changes go through `inventory.service.adjust()`, which updates the variant and inserts the movement in the same transaction.

**Commerce**
- `orders` — `reference text unique` (e.g. `EVO-` + 8 chars from an unambiguous alphabet), `checkout_token uuid unique` (**idempotency key** generated client-side per checkout attempt), `access_token_hash text` (sha-256 of a random 32-byte token for the confirmation page), `fulfilment_status ('pending_confirmation','confirmed','processing','shipped','delivered','cancelled','returned')`, `payment_status ('unpaid','pending','paid','failed','refunded','partially_refunded')`, `payment_method ('cod','konnect')`, `customer_name`, `phone`, `phone_normalized` (indexed), `email null`, `governorate_id → governorates`, `city`, `address_line`, `delivery_notes`, `shipping_method_id`, `subtotal_millimes`, `discount_millimes`, `shipping_millimes`, `tax_included_millimes`, `total_millimes CHECK = subtotal - discount + shipping`, `refunded_millimes`, `coupon_code null`, `terms_accepted_at`, `payment_expires_at null`, `purchase_tracked_at null`, `placed_at`. Indexes: `(placed_at desc)`, `(fulfilment_status)`, `(payment_status)`, `(payment_method)`.
- `order_items` — `order_id CASCADE`, `variant_id null SET NULL`, snapshot fields `product_id`, `product_name`, `sku`, `color_name`, `size`, `image_path`, `unit_price_millimes`, `quantity CHECK > 0`, `discount_millimes`, `line_total_millimes`.
- `order_events` — `order_id`, `type ('status_change','payment','note','refund','system')`, `from_status`, `to_status`, `note`, `actor_id null`, `created_at`. This is the order history plus internal notes.
- `payments` — `order_id`, `provider ('cod')`, `kind ('charge','refund')`, `status ('pending','succeeded','failed','cancelled','expired')`, `amount_millimes`, `provider_ref text`, `UNIQUE(provider, provider_ref)`, `raw jsonb` (secrets stripped), `collected_by null` (COD), `occurred_at`.
- `webhook_events` — `provider`, `event_key`, `UNIQUE(provider, event_key)`, `received_at`, `processed_at`, `result`.

**Promo**
- `coupons` — `code citext unique`, `description`, `type ('percent','fixed','free_shipping')`, `value int` (percent in **basis points**, fixed in millimes), `starts_at`, `ends_at`, `min_subtotal_millimes`, `max_discount_millimes null`, `usage_limit null`, `per_customer_limit null`, `eligibility ('all','first_order')`, `active`, `restore_on_cancel bool default true`, `restore_on_refund bool default false`, `uses_count int` (denormalised, maintained in the locked transaction).
- `coupon_products(coupon_id, product_id, mode ('include','exclude'))`, `coupon_collections(coupon_id, collection_id)`.
- `coupon_redemptions` — `coupon_id`, `order_id unique`, `phone_normalized`, `discount_millimes`, `status ('active','restored')`. Index `(coupon_id, phone_normalized) WHERE status='active'`.

**Shipping**
- `shipping_zones(name, position)`, `governorates(name unique, zone_id)` (all **24 seeded**), `shipping_methods(code unique, name, active, position)`, `shipping_rates(zone_id, method_id, rate_millimes, free_threshold_millimes null, eta_text)` with `UNIQUE(zone_id, method_id)`.

**Content and settings**
- `lookbooks` — `kind ('lookbook','campaign','editorial')`, `slug unique`, `title`, `intro`, `body` (markdown), `cover_path`, `status`, `position`, `published_at`, SEO fields.
- `lookbook_images(lookbook_id, storage_path, alt, caption, position)`, `lookbook_products(lookbook_id, product_id, position)`.
- `homepage_sections` — `type ('hero','featured_collections','product_rail','editorial','brand_story','lookbook_preview','banner')`, `position`, `visible`, `content jsonb`. Each type has its own **Zod schema** that is validated on save and on read. Product rails use `source: 'new'|'best_sellers'|'manual'`.
- `store_settings` — `key text pk`, `value jsonb`. Keys: `store` (name, contact, socials), `announcement`, `footer`, `seo_defaults`, `payments` (cod/konnect enabled), `tax`, `analytics.meta`, `analytics.ga4`. Each key has a Zod schema. This is the "analytics configuration" entity.
- `media_assets` — `bucket`, `path unique`, `mime`, `size_bytes`, `width`, `height`, `alt`, `folder`, `uploaded_by`.
- `rate_limits(key, window_start, count)` PK `(key, window_start)`.

**Deliberately not created** (per spec): customer accounts, profiles, address books, newsletter, reviews. **Also skipped:** carts/cart_items (see decisions) and a separate `product-gallery` bucket (see §10).

---

## 8. Administrator authentication and authorisation

- **Supabase Auth email + password** for admins. **Public sign-ups disabled** in the dashboard. Admins are invited by the owner, or the first owner is created by a bootstrap script (`ADMIN_SETUP.md`). Optional TOTP MFA (Supabase supports it) is recommended for `owner`.
- **Sessions:** `@supabase/ssr` HTTP-only cookies. `proxy.ts`/`middleware.ts` refreshes the session and redirects unauthenticated `/admin/*` to `/admin/login`. **The redirect is UX only, not the security boundary.**
- **The security boundary:** `requireAdmin(minRole?)` in `src/server/auth/require-admin.ts`. It validates the JWT server-side (`supabase.auth.getClaims()`/`getUser()`, never `getSession()` alone), loads the `admin_users` row, checks `active` and role, and throws/redirects otherwise. It is called in **every** admin layout, Server Action and route handler. Roles are never read from the client or from editable user metadata.
- **Roles:** `owner` (everything, including settings, payments, marketing and admin users) and `staff` (products, inventory, orders, content, promo codes). A two-role matrix is enough; add more only when a real need appears.
- **CSRF:** Server Actions get Next's built-in Origin check. Custom route handlers that mutate check `Origin` against `NEXT_PUBLIC_SITE_URL`. Cookies are `SameSite=Lax`.
- Every admin mutation writes to `audit_logs` (actor, before/after).

## 9. RLS policy strategy

- **RLS is enabled on every table in `public`**, enforced by a migration test that fails if any table lacks it.
- Helper functions: `is_admin()` and `has_admin_role(role)`, `SECURITY DEFINER`, `search_path=''`, `STABLE`, reading `admin_users` by `auth.uid()`.
- **anon / authenticated-non-admin:** `SELECT` only on published rows of `products`, `product_variants` (via the parent product's status), `product_images`, `collections` (+ joins), `categories`, `lookbooks` (+ images/products), `homepage_sections WHERE visible`, `governorates`, `shipping_*`, and a public-safe subset of settings (a `public_settings` **view** that excludes payment/analytics secrets). **No INSERT/UPDATE/DELETE for anon on any table.**
- **orders, order_items, payments, coupon_*, inventory_movements, audit_logs, webhook_events, media_assets, rate_limits:** admin-only `SELECT`. Writes happen only from server code over `DATABASE_URL` (the Postgres role bypasses RLS) **after** `requireAdmin` or checkout validation. RLS is defence in depth against the publishable key being abused through PostgREST.
- The `staff` role is denied `store_settings` keys `payments`/`analytics.*` and `admin_users` writes (owner only).
- **Tests:** pgTAP files in `supabase/tests` assert anon cannot read orders, cannot see drafts and cannot write anything, and that staff cannot edit owner-only settings.

## 10. Supabase Storage strategy

| Bucket | Public | Contents | Limits |
|---|---|---|---|
| `product-images` | yes | all product imagery (main + gallery; main = position 0) | 10 MB; jpeg/png/webp/avif |
| `campaign-images` | yes | hero, banners, campaigns; **hero video** allowed | images 10 MB; `video/mp4`,`video/webm` 50 MB **[VERIFY plan file-size cap]** |
| `lookbook-images` | yes | lookbook/editorial imagery | 10 MB images |
| `brand-assets` | yes | logo, OG image, favicons | 5 MB; png/svg/jpeg/webp (**SVG served with `Content-Disposition` / no inline scripts**, or disallowed if risky) |

- `product-gallery` is **merged into `product-images`**. A gallery is just ordered `product_images` rows, so a separate bucket adds policy surface for nothing. (Split it back out only if you insist.)
- **Private assets:** none are needed today. If invoices or exports are added, create a private `admin-private` bucket with signed URLs.
- **Policies** (`storage.objects`): public `SELECT` on the four buckets (published URLs only, since object names are unguessable UUIDs). `INSERT/UPDATE/DELETE` only `WHERE is_admin()`. Bucket-level `allowed_mime_types` and `file_size_limit` are set in the migration, and the server re-checks magic bytes and size before upload.
- **Uploads:** an admin Server Action validates the file and stores it at `{bucket}/{yyyy}/{uuid}.{ext}`. It records a `media_assets` row (width/height read server-side for CLS-free `next/image`). **Replace** = upload new + swap reference + delete old. **Delete** is blocked while a row references the asset (or the admin confirms cascade removal).
- **Delivery:** `next/image` through the **Netlify Image CDN** (responsive AVIF/WebP), not Supabase image transforms (paid plan). `remotePatterns` is limited to the project's storage host.

---

## 11. Frontend route structure
Exactly as listed in the master prompt §14 (customer + admin), plus `/admin/login` and `/admin/promo-codes/[id]` (code detail and analytics). There are no account, newsletter or review routes. Rendering:
- **Static + tag-revalidated:** `/`, `/shop`, `/collections/[slug]`, `/products/[slug]`, `/lookbook/*`, info and policy pages.
- **Dynamic:** `/search`, `/cart` (client), `/checkout`, `/order-confirmation/[reference]`, `/track-order`, all `/admin/*` (`noindex`).
- **Filters** live in URL search params (`?size=M&color=black&min=50000&max=200000&in_stock=1&sort=price_asc&page=2`) so they are shareable and crawlable. Canonical points to the unfiltered collection.
- **Quick-view:** an intercepting/parallel route (`@modal/(.)products/[slug]`) on product grids, so it has a real URL and the fallback is the full page.

### Design system (Phase 3)
- **Palette:** pure monochrome (`#0A0A0A` ink, `#FFFFFF` paper, `#F2F2F0` stone, `#8A8A8A` muted) plus one functional accent for sale and error. The photography and the grunge logo provide the energy.
- **Type:** a high-contrast editorial display face (candidates: a licensed grotesk or condensed face, e.g. via Google Fonts *Archivo/Archivo Narrow* or *Inter Tight* for UI, plus a serif such as *Instrument Serif* for editorial headlines). Self-hosted via `next/font`. Final pick happens in Phase 3 with a type specimen for approval.
- **Spacing:** 4px base, section rhythm 96/128px desktop and 56/72px mobile, 12-col grid desktop / 4-col mobile, 16px mobile gutter.
- **Motion:** 200–600 ms, ease-out, opacity and transform only. Image reveal on scroll, cart drawer slide, gallery crossfade. Honour `prefers-reduced-motion`. No parallax-everywhere and no bouncing.
- **Components:** built in-house on Tailwind with accessible primitives. **[decide in Phase 3]** Radix primitives for Dialog/Select/Accordion to avoid hand-rolling a11y.

## 12. Admin dashboard architecture
- **Shell:** sidebar plus top bar in `admin/(protected)/layout.tsx`. Every page is an RSC that calls `requireAdmin` and reads through `server/services`. Mutations are Server Actions taking Zod-validated `FormData`, returning `{ok, errors}`, and calling `revalidateTag` + audit.
- **Shared pieces:** a `DataTable` (server-side search/filter/pagination via search params), `ImageUploader` (drag-reorder → batch `position` update), status badges, KPI tiles, and one small chart lib (**[decide]** Recharts, lazy-loaded in admin only).
- **Reports (`reports.service.ts`)** are pure SQL aggregates over `orders`/`payments`, with explicit definitions:
  - **Gross sales** = Σ subtotal of non-cancelled orders.
  - **Discounts** = Σ discount.
  - **Refunds** = Σ `payments.kind='refund' AND status='succeeded'`.
  - **Net revenue (collected)** = Σ succeeded charges − refunds. **COD counts only once marked collected.**
  - **Uncollected COD** = Σ total of COD orders, not cancelled, with `payment_status <> 'paid'`.
  - AOV, orders by status, best sellers (Σ qty from order_items of non-cancelled orders), low stock (`stock_on_hand <= low_stock_threshold`), promo performance (from `coupon_redemptions`).
- **Order workflow:** `pending_confirmation → confirmed → processing → shipped → delivered` (or `cancelled`/`returned`), as an explicit transition map in `orders.service.ts`. Cancel restores stock (movement `order_cancel`) and the coupon (if `restore_on_cancel`). "Mark COD collected" creates a `payments` charge (succeeded) and sets `payment_status=paid`. Refunds create a `kind='refund'` row (manual record for COD; Konnect refunds are recorded manually unless the API supports them **[VERIFY]**). Every transition creates an `order_events` row.
- **Admin analytics page `/admin/analytics`** shows store data from Postgres only. It **does not** show GA4 numbers unless the optional GA Data API is wired up, and it labels clearly which source each number comes from.

## 13. Analytics architecture

- **Files:** as suggested in §9 of the prompt under `src/lib/analytics/`.
  - `analytics.types.ts`: a normalised `CommerceEvent` union (`view_item`, `add_to_cart`, `purchase`…) with `items: {id, name, variant, category, price_millimes, quantity}`.
  - `analytics.events.ts`: builders plus Zod validation, including millimes → TND decimal conversion at the boundary.
  - `analytics.dispatcher.ts`: fan-out to enabled providers, try/catch per provider (**never throws into checkout**), dedup by `event_id` (in-memory + sessionStorage set).
  - `meta-pixel.provider.ts` / `ga4.provider.ts`: map the normalised event to `fbq('track', 'AddToCart', {...}, {eventID})` / `gtag('event','add_to_cart',{...})`.
  - `consent.service.ts`: categories (necessary/analytics/marketing) stored in a first-party cookie `evo_consent` (versioned, 6-month expiry).
- **Loading:** provider scripts are injected **only after** the matching consent (GA4 → analytics; Meta → marketing). Config comes from `store_settings` (Pixel ID, Measurement ID, enabled, test/debug) rendered into the layout, so admins change it without a redeploy. Env IDs act only as defaults. GA4 Consent Mode v2 defaults to `denied` until consent is given.
- **Event mapping:** PageView/page_view (route change), ViewContent/view_item, view_item_list, select_item, Search/search, AddToCart/add_to_cart, remove_from_cart, view_cart, InitiateCheckout/begin_checkout, add_shipping_info, AddPaymentInfo/add_payment_info, Purchase/purchase, Lead (contact form submit). Currency is `TND` with values as decimals (e.g. `89.000` → `89`).
- **Purchase — once, server-verified:** the confirmation page receives the purchase payload from the server **only when** `orders.purchase_tracked_at IS NULL`. It is set atomically (`UPDATE … SET purchase_tracked_at=now() WHERE id=$1 AND purchase_tracked_at IS NULL RETURNING`). `event_id`/`transaction_id` = order reference. Reloads and shares never re-fire it.
- **COD policy (default; documented in `ANALYTICS_POLICY.md`):**
  - COD: `Purchase`/`purchase` fires at **order placement** with `payment_type: 'cod'` (Meta custom data) and the coupon. Rationale: ad platforms need the conversion signal. In the docs and admin UI this is labelled "order placed (COD, not collected)". **Store revenue reporting never uses analytics data.** If a COD order is cancelled or refused, a GA4 `refund` is sent server-side via the **Measurement Protocol** when `GA4_API_SECRET` is configured. Otherwise it is listed as "not reported to GA4".
  - Konnect: `Purchase` fires only after the server has **verified** the payment as succeeded.
  - Alternative (one setting, if preferred): fire Purchase for COD only on collection, which needs server-side delivery (CAPI/MP) because the customer is no longer on the site.
- **Meta CAPI:** architecture only (the provider interface has a server variant; `event_id` is already shared). **Not implemented and not claimed.** If built later: `META_ACCESS_TOKEN` server-only, SHA-256 hashed normalised phone/email, only with marketing consent.
- **Never sent:** addresses, names, raw phone/email, payment data. A PII guard in `analytics.events.ts` rejects unknown keys.
- **Debug:** `?evo_debug=1` (admin cookie only) logs dispatched events to the console. The admin marketing pages show a "last events dispatched by this browser" panel, explicitly labelled as dispatched, not received.

## 14. Promo code architecture

- **Pure engine** `src/server/services/promo.ts` → `evaluateCoupon(coupon, cart, ctx) → {ok, discount_millimes, lineDiscounts[], freeShipping, reason}` with no I/O, so it is fully unit-testable. Order of checks: exists → active → within dates → global limit → per-customer limit (by `phone_normalized`, active redemptions) → eligibility (`first_order`: no prior non-cancelled order with that phone) → eligible lines (include products/collections minus excludes; empty include = all) → min subtotal on **eligible** lines → compute.
- **Maths (integer):** percent = `floor(eligibleSubtotal × bps / 10000)`, capped by `max_discount`, capped at the eligible subtotal (**never negative**). The fixed amount is allocated across eligible lines pro-rata, with the remainder put on the last line, so refunds per line are exact. Free shipping sets shipping to 0 (and the shipping discount is reported separately in analytics).
- **Cart preview:** `validatePromo` Server Action (rate-limited 10/min/IP). Advisory only.
- **Redemption (concurrency-safe), inside the order transaction:** `SELECT … FROM coupons WHERE code=$1 FOR UPDATE` → re-run `evaluateCoupon` with live counts → `INSERT coupon_redemptions` (`UNIQUE(order_id)`) → `uses_count = uses_count + 1`. The row lock serialises concurrent redeemers, so limits cannot be exceeded.
- **Restore rules:** on cancel (`restore_on_cancel`) or refund (`restore_on_refund`) the redemption becomes `restored` and `uses_count -1`, in the same transaction as the status change.
- **Admin:** list (search by code, filter active/expired/type), create/edit/duplicate/delete (delete is blocked if redemptions exist → deactivate instead), activate toggle, detail page with analytics. Analytics are total uses, unique phones, Σ discount, gross order revenue (Σ subtotal), revenue after discount (Σ total − shipping), AOV, and uses per day. **CSV export** is a route handler that streams redemptions + order refs (no addresses).

## 15. Payment architecture

> **Cash on delivery only (2026-12-07).** Konnect was removed; the Konnect bullets below are history, not the plan.

- **Interface** `PaymentProvider { initiate(order) → {redirectUrl?}; verify(ref) → PaymentResult }` with `cod.ts` and `konnect.ts`. The checkout shows Konnect **only if** its env vars are set **and** it is enabled in settings. COD works with zero credentials.
- **COD:** the order is created with `payment_status='unpaid'` and `fulfilment_status='pending_confirmation'`. Stock is decremented at placement (reserved). Admin confirms the order (phone call) → ships → marks it collected (creates the payment row, sets `paid`) or cancels/refuses (stock + coupon restored).
- **Konnect** **[VERIFY all against current Konnect docs at Phase 11]**:
  - Init: `POST {KONNECT_API_URL}/payments/init-payment` with header `x-api-key`, body `receiverWalletId`, `amount` (Konnect amounts for TND are in **millimes**, which matches the storage), `token: 'TND'`, `orderId: reference`, `webhook`, `successUrl`/`failUrl`, `lifespan`. Store the returned `paymentRef` as `payments.provider_ref` (status `pending`), set `orders.payment_status='pending'` and `payment_expires_at`, then redirect to `payUrl`.
  - **Webhook:** Konnect (as last documented) calls the webhook URL with `?payment_ref=…` and **does not sign the request**. So "signature verification" becomes: **never trust the webhook payload; always call `GET /payments/{paymentRef}` server-side with the API key** and act on that response. Also check that amount and order match the DB. If Konnect now offers signing, add HMAC verification with `KONNECT_WEBHOOK_SECRET`.
  - **Idempotency:** `INSERT INTO webhook_events (provider, event_key=paymentRef+status) ON CONFLICT DO NOTHING`. Processing is skipped if already processed. The state transition is guarded (`UPDATE payments SET status=… WHERE status='pending'`).
  - The success/fail return URLs also trigger the same `verify()` (the user may land before the webhook arrives), which is idempotent.
  - **Expiry:** a pg_cron job every 5 minutes cancels Konnect orders still `pending` past `payment_expires_at` and releases stock + coupon (movement `payment_expired`).
  - States are mapped as: completed → `paid`, failed → `failed`, cancelled/expired → `failed` + order `cancelled`. Payment status and fulfilment status stay **separate columns**.
- **Credentials:** `KONNECT_API_KEY`, `KONNECT_WALLET_ID` (receiverWalletId), `KONNECT_API_URL` (sandbox `api.sandbox.konnect.network/api/v2` vs production). These replace the prompt's `KONNECT_MERCHANT_ID`/`KONNECT_WEBHOOK_SECRET`, pending verification.

## 16. Checkout and order flow (server)

`placeOrder(input)` Server Action:
1. Rate limit (5 orders / 10 min / IP + phone) → Zod-validate (name, phone via `lib/phone.ts`, governorate id, city, address, notes ≤ 500, method, terms=true, `checkout_token`).
2. **Idempotency:** if `checkout_token` already exists → return that order (prevents double-submit duplicates).
3. One DB transaction:
   - Load variants by id `ORDER BY id FOR UPDATE`. Reject inactive, unpublished or insufficient stock (return per-line errors).
   - Price from the DB only (sale price if set).
   - Shipping from `governorate → zone → shipping_rates` (free threshold applied to the subtotal after discount).
   - Lock and evaluate the coupon.
   - Compute totals.
   - Insert order + items + redemption + movements, and decrement stock.
   - Insert `order_events` (placed).
4. After commit: COD → redirect to `/order-confirmation/{reference}?t={token}`. Konnect → `initiate()` → redirect to payUrl. If Konnect init fails, the order is still recorded and the customer can retry or switch to COD.

- **Phone:** strip spaces/dashes/`+216`/`00216`, require 8 digits starting with **2, 3, 4, 5, 7 or 9** **[VERIFY current Tunisian numbering plan]**, store E.164 `+216XXXXXXXX`.
- **Confirmation page** requires a reference **and** a valid token (constant-time hash compare). Without the token → 404.
- **Track order:** reference + phone (normalised match), rate-limited (10/min/IP), with a generic error message. It shows statuses, items and the city only, never the full address.
- **Cart validation:** the cart page also calls `repriceCart()` (read-only) to show current prices/stock and remove unavailable lines with a notice.

## 17. Security strategy (summary)
RLS on all tables plus pgTAP tests. Every admin entry point calls `requireAdmin`. Zod at every trust boundary (forms, webhook, settings JSON, homepage section JSON). Drizzle parameterised queries (no string-built SQL). React escaping plus sanitised markdown (`rehype-sanitize`). No `dangerouslySetInnerHTML` except JSON-LD (built from server data, `<` escaped). CSP and security headers in `netlify.toml` (allow-listing GA/Meta hosts only when used). Postgres rate limits on checkout, promo, tracking, contact and the admin login wrapper (Supabase Auth has its own limits). Upload validation (MIME + magic bytes + size). Server-only modules marked `import 'server-only'`. Secrets never in `NEXT_PUBLIC_*`. Webhook verify-by-refetch plus idempotency. Coupon and stock row locks. Append-only audit logs. **Backups:** Supabase daily backups (PITR on Pro, recommended before launch) plus a documented restore drill in `DEPLOYMENT.md`.

## 18. Testing strategy
- **Vitest unit:** `money.ts`, `phone.ts`, `promo.ts` (every rule, rounding, caps, excludes, never negative), shipping calc, cart pricing, variant/stock validation, checkout Zod schemas, analytics builders (TND conversion, PII guard, dedup).
- **Vitest integration (local `supabase start`):** `placeOrder` happy path; out of stock; **concurrency** (20 parallel orders for 5 units → exactly 5 succeed); coupon with usage_limit=1 under parallel redemption → exactly 1; duplicate `checkout_token`; cancel restores stock and coupon; Konnect webhook with a mocked API (success, failed, duplicate delivery → processed once, forged ref → rejected); requireAdmin (anon, non-admin user, staff vs owner); storage policies (anon upload denied).
- **pgTAP:** RLS matrix per table and role. A test fails if any public table lacks RLS.
- **Playwright E2E** (against a seeded local stack, desktop + mobile viewport): all customer and admin workflows listed in the prompt §15, consent (no GA/Meta requests before consent, verified via network interception), purchase event fired once (reload doesn't re-fire), and an English-only check (`html[lang=en]`, no `dir=rtl`, no locale switcher).
- **CI:** GitHub Actions (when the repo exists) runs lint, typecheck, unit, integration and E2E with the Supabase CLI.

## 19. Netlify deployment strategy
- Netlify auto-detects Next.js and applies its **OpenNext-based adapter** (no manual plugin needed in current versions) **[VERIFY]**. `netlify.toml`: build `npm run build`, Node LTS, security headers/CSP, `[images] remote_images = ["https://<project>.supabase.co/storage/v1/object/public/.*"]`.
- Server Actions and route handlers run as Netlify Functions. Keep DB access through the **Supavisor transaction pooler** (port 6543) to survive serverless concurrency.
- **Env:** see `.env.example`: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SECRET_KEY` (or legacy `SUPABASE_SERVICE_ROLE_KEY`), `DATABASE_URL`, `NEXT_PUBLIC_SITE_URL`, `KONNECT_API_URL`, `KONNECT_API_KEY`, `KONNECT_WALLET_ID`, optional `GA4_API_SECRET`, optional `META_ACCESS_TOKEN` (unused until CAPI), and optional default `NEXT_PUBLIC_GA4_MEASUREMENT_ID`/`NEXT_PUBLIC_META_PIXEL_ID`. The build must succeed with every optional variable empty.
- Environments: Supabase **staging + production** projects. Netlify deploy previews point at staging. Migrations are applied by `supabase db push` in CI before deploy.
- Docs to write: `DEPLOYMENT.md`, `DATABASE_SETUP.md`, `ADMIN_SETUP.md`, `ANALYTICS_POLICY.md`.

