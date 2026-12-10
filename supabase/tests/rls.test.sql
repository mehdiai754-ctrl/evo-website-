-- RLS suite (PLAN.md §9). Run: npm run db:test
begin;
create extension if not exists pgtap with schema extensions;
select plan(24);

-- ── Structure ──────────────────────────────────────────────────────────
select is_empty(
  $$ select tablename from pg_tables where schemaname = 'public' and not rowsecurity $$,
  'RLS is enabled on every table in public');

select is_empty(
  $$ select p.proname from pg_proc p join pg_namespace n on n.oid = p.pronamespace
     where n.nspname = 'public' and p.prosecdef $$,
  'no SECURITY DEFINER function is exposed in public');

-- Fixtures (as postgres): a draft product, a staff and an owner admin.
insert into public.products (id, slug, name, price_millimes, status)
values ('00000000-0000-0000-0000-0000000000d1', 'secret-draft', 'Secret draft', 10000, 'draft');
insert into public.product_variants (product_id, sku, color_name, color_hex, size, stock_on_hand)
values ('00000000-0000-0000-0000-0000000000d1', 'EVO-DRAFT-1', 'Black', '#000000', 'M', 5);
insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-00000000a001', 'staff@test.local'),
  ('00000000-0000-0000-0000-00000000a002', 'owner@test.local'),
  ('00000000-0000-0000-0000-00000000a003', 'customer@test.local');
insert into public.admin_users (user_id, role) values
  ('00000000-0000-0000-0000-00000000a001', 'staff'),
  ('00000000-0000-0000-0000-00000000a002', 'owner');

-- ── anon ───────────────────────────────────────────────────────────────
set local role anon;
set local request.jwt.claims = '{"role":"anon"}';

select throws_ok($$ select * from public.orders $$, '42501', null, 'anon cannot read orders');
select throws_ok($$ select * from public.order_items $$, '42501', null, 'anon cannot read order items');
select throws_ok($$ select * from public.coupons $$, '42501', null, 'anon cannot read coupons');
select throws_ok($$ select * from public.admin_users $$, '42501', null, 'anon cannot read admin users');
select throws_ok($$ select * from public.audit_logs $$, '42501', null, 'anon cannot read audit logs');
select throws_ok($$ select * from public.inventory_movements $$, '42501', null, 'anon cannot read the stock ledger');

select ok((select count(*) from public.products) > 0, 'anon reads published products');
select is((select count(*) from public.products where status <> 'published'), 0::bigint, 'anon sees no draft products');
select is((select count(*) from public.product_variants where sku = 'EVO-DRAFT-1'), 0::bigint, 'anon sees no variants of drafts');
select is((select count(*) from public.store_settings where key like 'analytics.%'), 0::bigint,
  'anon cannot read analytics settings');
select ok((select count(*) from public.governorates) = 24, 'anon reads the 24 governorates');

select throws_ok($$ insert into public.products (slug, name, price_millimes) values ('x', 'x', 1) $$, '42501', null, 'anon cannot insert products');
select throws_ok($$ update public.store_settings set value = '{}' where key = 'store' $$, '42501', null, 'anon cannot update settings');
select throws_ok($$ insert into storage.objects (bucket_id, name) values ('product-images', 'hack.jpg') $$, '42501', null,
  'anon cannot upload to storage');

-- ── authenticated, not an admin ────────────────────────────────────────
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000a003","role":"authenticated"}';
select is((select count(*) from public.orders), 0::bigint, 'a non-admin user reads no orders');
update public.store_settings set value = '{"hacked":true}' where key = 'store';
select isnt((select value from public.store_settings where key = 'store'), '{"hacked":true}'::jsonb, 'a non-admin user cannot update settings');

-- ── staff ──────────────────────────────────────────────────────────────
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000a001","role":"authenticated"}';
select ok((select count(*) from public.orders) > 0, 'staff reads orders');
update public.store_settings set value = '{"by":"staff"}' where key = 'analytics.meta';
select isnt((select value from public.store_settings where key = 'analytics.meta'), '{"by":"staff"}'::jsonb, 'staff cannot edit owner-only analytics settings');
update public.store_settings set value = '{"by":"staff"}' where key = 'store';
select is((select value from public.store_settings where key = 'store'), '{"by":"staff"}'::jsonb, 'staff can edit store settings');
update public.store_settings set value = '{"vat_rate_bps":-5000}' where key = 'tax';
select is((select value->>'vat_rate_bps' from public.store_settings where key = 'tax'), '1900', 'staff cannot edit tax settings');

-- ── owner ──────────────────────────────────────────────────────────────
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000a002","role":"authenticated"}';
update public.store_settings set value = '{"by":"owner"}' where key = 'analytics.meta';
select is((select value from public.store_settings where key = 'analytics.meta'), '{"by":"owner"}'::jsonb, 'owner can edit analytics settings');
select throws_ok($$ insert into storage.objects (bucket_id, name) values ('product-images', 'direct.jpg') $$, '42501', null,
  'even the owner uploads only through the server (size and magic-byte checks)');

select * from finish();
rollback;
