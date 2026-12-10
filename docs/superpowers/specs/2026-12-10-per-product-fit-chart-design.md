# Per-product fit chart — design (B9)

## Why
"Find my size" must work on every product. Products don't share the same sizes, so a shared size guide can't describe them. The owner fills the measurements while adding or editing the product, in the same form.

## Goals
- Each product has its own fit chart (garment type, fit, stretch, measurements per size).
- The product form has a "Fit chart" section whose rows follow the product's variant sizes live.
- Saving never blocks on the chart. An incomplete or empty chart saves, and admin shows a warning (in the form after saving and in the product list).
- Storefront: "Find my size" shows only when the chart covers every active size with every required measurement. Otherwise it's hidden.
- The customer "Size guide" table is generated from the same chart (columns = the measurements, rows = sizes, in cm), so measurements are entered once. No chart = no Size guide link.

## Non-goals / anti-goals
- No shared guides, no copy-from-another-product (can come later).
- A failure even if it works: a stale or partial chart showing a wrong recommendation, or the save blocked by the chart.

## Approaches
- **A. Chart on the product (picked by the owner).** `products.fit_chart jsonb`, edited in the product form.
- B. A private size guide per product: reuses code but leaves a confusing 1:1 table.
- C. Shared guides plus a picker: editing one product changes others, and different sizes can't share one. Rejected.

## Decisions
- **Data:** migration adds `products.fit_chart jsonb null`, then drops `products.size_guide_id` and the `size_guides` table. Hosted DB has no fit charts yet, so no data is lost except the old text tables (see Consequence).
- **Saving partial work:** the chart is stored as typed, including empty cells, so nothing the owner typed is lost. Strict validation (`fitChartSchema` + `chartForSizes`) runs on read for the storefront. Numbers are still range-checked on save (1–300 cm).
- **No sizing:** garment type gets a "None (no Find my size)" option, e.g. caps and bags. No warning for those.
- **Warning text:** "Find my size is hidden on this product: measurements missing for sizes X, Y."
- **Removed:** admin Size guides pages, nav entry, `FitChartForm` route/action, size guide reads/writes in the data layer and mock data. The editing table moves into the product form.
- **Seed/mock:** sample products get per-product charts from the old sample values.

## Consequence the owner accepts
After deploy, the live "Size guide" link disappears from every product until its chart is filled in admin, because the old text tables are not carried over.

## Left to the builder
Exact layout of the section in the form, the list-page warning style, test placement (unit test for the strict read check and partial-save parsing, e2e on the product form), and the hosted migration via the SQL Editor (see memory: hosted-supabase-migrations).
