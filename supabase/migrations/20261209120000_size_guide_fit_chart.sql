-- B9 Find my size: garment measurements per size for the size engine. Validated in the app (src/lib/fit/chart.ts);
-- null or invalid = the feature stays hidden for products on this guide. Read access comes from the existing size_guides policies.
alter table public.size_guides add column fit_chart jsonb;
