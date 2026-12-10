# Per-product fit chart Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Move the Find my size fit chart from shared size guides onto each product, edited in the product form, with a warning (never a block) when it's incomplete.

**Architecture:** `products.fit_chart jsonb` holds a lenient *draft* (whatever the owner typed). The admin form edits the draft next to the variants. The storefront derives a strict `FitChart` from the draft only when it covers every active size; that strict chart feeds both FitFinder and the generated Size guide table. Size guides (table, admin pages, data functions) are deleted.

**Tech Stack:** Next.js (App Router, server actions), Drizzle + Supabase Postgres, zod, Vitest, Playwright.

**Spec:** `docs/superpowers/specs/2026-12-10-per-product-fit-chart-design.md`

## Global Constraints

- Saving a product never fails because of the fit chart; only non-numeric or out-of-range (not 1–300) values are field errors.
- Find my size and the Size guide link show only when the chart covers every active size with every required measurement for its category.
- Garment type "None" (`category: "none"`) = no Find my size, no warning.
- Warning copy: `Find my size is hidden on this product: measurements missing for sizes ${sizes.join(", ")}.`
- Local DB only until the last task (memory: deploy-last, hosted-supabase-migrations). E2E per memory e2e-persistent-db.

## Review Focus

1. A size renamed or removed in the variants after measurements were typed: the stale row must not count, and the new size must show as missing.
2. An inactive variant's size: it is not required for Find my size (matches today's `chartForSizes` on active sizes).
3. Switching garment type after typing: measurements for columns the new type doesn't use are dropped on save, and the newly required ones show as missing.
4. Duplicate product: the copy keeps the fit chart.
5. A decimal comma (`"96,5"`) is accepted as 96.5, as the old form did.

---

### Task 1: Draft schema and the strict derivation

**Files:**
- Modify: `src/lib/fit/chart.ts`
- Test: `tests/unit/fit-chart.test.ts` (new)

**Interfaces:**
- Produces:
  - `fitDraftSchema` (zod) and `type FitDraft = { category: Category | "none"; fit: Fit; stretch: Stretch; sizes: { size: string; measures: Partial<Record<Measure, number>> }[] }`. Measures: each number > 0 and ≤ 300; no required-measure check, no min sizes.
  - `missingFitSizes(draft: FitDraft | null, sizes: string[]): string[] | null` — `null` when `draft?.category === "none"` or `sizes` is empty; otherwise the sizes (in `sizes` order) lacking any `requiredMeasures(category)` value. `draft === null` → all of `sizes`.
  - `chartForProduct(draft: FitDraft | null, sizes: string[]): FitChart | null` — strict chart restricted to `sizes` (in that order) when `missingFitSizes` returns `[]`, else `null`. Replaces `chartForSizes`.
  - `parseFitDraft(raw: unknown): FitDraft | null` — safeParse, invalid → `null`. Replaces `parseFitChart`.

- [ ] **Step 1: Write the failing tests** — `missingFitSizes(null, ["S","M"])` → `["S","M"]`; tee draft with S complete and M missing shoulders → `["M"]`; draft has extra size "XXL" not in sizes → ignored; `category: "none"` → `null`; `chartForProduct` on a complete tee draft returns `fitChartSchema`-valid chart with only the requested sizes; incomplete → `null`; `parseFitDraft({category:"tee", ..., sizes:[{size:"S", measures:{chest: 400}}]})` → `null`.
- [ ] **Step 2:** `npx vitest run tests/unit/fit-chart.test.ts` → FAIL (exports missing).
- [ ] **Step 3: Implement** in `chart.ts`; delete `chartForSizes` and `parseFitChart`; update the file header comment to "stored as products.fit_chart".
- [ ] **Step 4:** same command → PASS; `npx vitest run tests/unit/fit-engine.test.ts` → PASS.
- [ ] **Step 5: Commit** `B9: lenient per-product fit chart draft and strict derivation`.

### Task 2: Database and data layer

**Files:**
- Create: `supabase/migrations/20261210120000_product_fit_chart.sql`
- Modify: `src/server/db/schema.ts`, `src/server/db/relations.ts`, `src/server/data/types.ts`, `src/server/data/supabase/read.ts`, `src/server/data/supabase/admin.ts`, `src/server/data/index.ts`, `src/server/data/mock/seed.ts`, `src/server/data/mock/catalog.ts`, `scripts/gen-seed.mts`, `supabase/seed.sql` (regenerated), `src/lib/validation/catalog.ts`
- Test: `tests/unit/seed.test.ts`, `tests/unit/catalog-admin.test.ts`, `tests/integration/catalog.test.ts`

**Interfaces:**
- Consumes: `fitDraftSchema`, `parseFitDraft`, `FitDraft` (Task 1).
- Produces: `Product.fitChart: FitDraft | null` (replaces `Product.sizeGuide`; `SizeGuide` type deleted). `productFormSchema` output gains `fitChart: FitDraft | null`, sent as JSON field `fitChart` (same `json(...)` helper as `variants`); measures for categories' unused columns are stripped by the action layer in Task 3, not here. `saveProduct` writes `fit_chart`; `duplicateProduct` copies `fit_chart` instead of `size_guide_id`.

- [ ] **Step 1: Migration:** `alter table public.products add column fit_chart jsonb;` then `alter table public.products drop column size_guide_id;` then `drop table public.size_guides;` (its policies and index go with it). Comment line: null or incomplete = Find my size hidden.
- [ ] **Step 2:** Reset local DB (`npx supabase db reset`) → applies cleanly.
- [ ] **Step 3: Failing tests:** in `seed.test.ts` every non-Accessories mock product has a `fitChart` where `missingFitSizes(p.fitChart, activeSizes)` is `[]`, and Accessories have `null`; in `catalog-admin.test.ts` `productFormSchema` accepts `fitChart: ""`/missing as `null` and a JSON draft with an empty measures object; in `integration/catalog.test.ts` save → read round-trips `fitChart`, and duplicate keeps it.
- [ ] **Step 4:** `npm test` and `npm run test:integration` → the new assertions FAIL.
- [ ] **Step 5: Implement:** Drizzle `fitChart: jsonb("fit_chart")` on `products`, drop `sizeGuideId`, `sizeGuides` and `sizeGuidesRelations`/the products→sizeGuide relation. `read.ts` maps `fitChart: parseFitDraft(p.fitChart)` and stops selecting `size_guides`. Delete `listSizeGuides`, `getSizeGuide`, `saveFitChart`, `AdminSizeGuide` and their exports. Mock seed: per-product `fitChart` from the old APPAREL/BOTTOMS chart values, restricted to each product's sizes. `gen-seed.mts` writes `fit_chart` on products and no `size_guides` insert; regenerate `supabase/seed.sql` with it.
- [ ] **Step 6:** `npm test`, `npm run test:integration`, `npm run typecheck` → PASS (typecheck will still fail in files Tasks 3–4 change; fix only the data-layer ones here and confirm the remaining errors are in `products/[slug]/page.tsx`, `size-guides/*`, `fit-chart-form.tsx`).
- [ ] **Step 7: Commit** `B9: fit chart on products, size_guides dropped`.

### Task 3: Product form Fit chart section and the warning

**Files:**
- Create: `src/components/admin/fit-chart-fields.tsx` (from `fit-chart-form.tsx`, which is deleted)
- Modify: `src/components/admin/product-form.tsx`, `src/app/admin/(protected)/products/actions.ts`, `src/app/admin/(protected)/products/page.tsx`, `src/app/admin/(protected)/products/[id]/page.tsx`, `src/components/admin/nav.tsx`
- Delete: `src/app/admin/(protected)/size-guides/` (all), `src/components/admin/fit-chart-form.tsx`
- Test: `e2e/admin-catalog.spec.ts`

**Interfaces:**
- Consumes: `FitDraft`, `missingFitSizes`, `requiredMeasures` (Task 1); `Product.fitChart` (Task 2).
- Produces: `FitChartFields({ sizes, value, onChange, errors }: { sizes: string[]; value: FitDraft | null; onChange: (d: FitDraft) => void; errors: Record<string,string> })` — controlled; garment type select includes `none` labelled "None (no Find my size)"; when `none`, the table is hidden. `ProductForm` holds the draft in state, passes `sizes` = distinct sizes of active variant rows in row order, and posts it as hidden `fitChart` JSON. Text inputs keep the typed string; conversion (`","`→`"."`, empty → omitted, drop measures not in `requiredMeasures(category)`, drop sizes not in the variants) happens in one pure function `draftFromInputs` exported from `fit-chart-fields.tsx` and called before serialising.

- [ ] **Step 1: Failing e2e** (`admin-catalog.spec.ts`): create a product with sizes S, M and no measurements → saves, shows the warning naming `S, M`; fill S and M (tee: chest, shoulders) → save → no warning, product list has no "Fit chart missing" badge; add variant size L → save → warning names `L`; set garment type None → save → no warning. Also: type `96,5` → saved value shows `96.5`.
- [ ] **Step 2:** `npx playwright test e2e/admin-catalog.spec.ts` → FAIL.
- [ ] **Step 3: Implement.** Section heading "Fit chart (Find my size)" placed right after "Variants, SKUs and stock". Warning: `Notice` (tone `warning` if the admin `Notice` has it, else default) on the product edit page from `missingFitSizes(product.fitChart, activeSizes)`; the product list shows a muted `Badge` "Fit chart missing" for products where it is a non-empty array. Remove "Size guides" from `nav.tsx`. Field errors from zod paths under `fitChart` map to `m:<size>:<measure>` keys as the old action did.
- [ ] **Step 4:** same e2e → PASS; `npm run typecheck`, `npm run lint` → only remaining errors in the storefront page (Task 4).
- [ ] **Step 5: Commit** `B9: fit chart edited in the product form, warning when incomplete`.

### Task 4: Storefront uses the product's chart

**Files:**
- Modify: `src/app/(store)/products/[slug]/page.tsx`, `src/components/store/product-detail.tsx` (comment only)
- Test: `e2e/product.spec.ts`

**Interfaces:**
- Consumes: `chartForProduct` (Task 1), `Product.fitChart` (Task 2).
- Produces: `SizeGuideTable({ chart }: { chart: FitChart })` — columns `Size` + `LABEL[m] (cm)` for `requiredMeasures(chart.category)`, one row per size; the `LABEL` map moves to `src/lib/fit/config.ts` as `MEASURE_LABEL` so admin and store share it.

- [ ] **Step 1: Failing e2e:** a seeded tee shows the "Size guide" link and Find my size; its table header contains `Chest (cm)`; an Accessories product shows neither.
- [ ] **Step 2:** `npx playwright test e2e/product.spec.ts` → FAIL.
- [ ] **Step 3: Implement:** `const fit = chartForProduct(product.fitChart, activeSizes)`; pass `fitChart={fit}` and render the Size guide sheet only when `fit`.
- [ ] **Step 4:** full checks: `npm test`, `npm run test:integration`, `npm run typecheck`, `npm run lint`, `npm run build`, `npx playwright test` → all PASS.
- [ ] **Step 5: Commit** `B9: storefront Find my size and size guide from the product's fit chart`.

### Task 5: Hosted rollout (needs the owner's OK)

- [ ] **Step 1:** Ask the owner before touching the live site. Order matters, so the live site never runs code against a schema it can't read: first run only `add column fit_chart` on hosted Supabase via the SQL Editor (memory: hosted-supabase-migrations). The old code still works with it.
- [ ] **Step 2:** Merge to `main` and push to `mehdi main` (Netlify builds from it; memory: netlify-site); wait for the deploy to go live.
- [ ] **Step 2b:** Then run the two drop statements and record the migration in `supabase_migrations.schema_migrations`.
- [ ] **Step 3:** Verify live: a product page with no chart shows neither link; after the owner fills one chart in admin, that product shows Find my size.
- [ ] **Step 4:** Update PLAN.md B9 status per CLAUDE.md (✅ only if every B9 "Done when" check passed).
