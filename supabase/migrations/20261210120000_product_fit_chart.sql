-- B9: Find my size measurements move from shared size guides onto each product.
-- fit_chart is the admin's draft; null or incomplete = Find my size hidden on that product. Read access comes from the products policies.
alter table public.products add column fit_chart jsonb;
alter table public.products drop column size_guide_id;
drop table public.size_guides;
