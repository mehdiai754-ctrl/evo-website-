-- RLS (PLAN.md §9). Server code writes over DATABASE_URL (bypasses RLS); these policies are
-- defence in depth against the publishable key being used directly against PostgREST.

-- ── Helpers (private schema: not callable through the Data API) ─────────
create function private.is_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.admin_users
    where user_id = (select auth.uid()) and active
  );
$$;

-- Owner satisfies every role; staff satisfies only 'staff'.
create function private.has_admin_role(required public.admin_role) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.admin_users
    where user_id = (select auth.uid()) and active
      and (role = 'owner' or role = required)
  );
$$;

revoke all on function private.is_admin() from public;
revoke all on function private.has_admin_role(public.admin_role) from public;
grant usage on schema private to anon, authenticated;
grant execute on function private.is_admin() to anon, authenticated;
grant execute on function private.has_admin_role(public.admin_role) to anon, authenticated;

-- ── Table privileges: least privilege, RLS filters rows on top ─────────
revoke all on all tables in schema public from anon, authenticated;

-- Storefront-readable tables (rows still filtered by the policies below).
grant select on
  public.categories, public.size_guides, public.products, public.product_variants, public.product_images,
  public.product_categories, public.collections, public.collection_products,
  public.lookbooks, public.lookbook_images, public.lookbook_products, public.homepage_sections,
  public.shipping_zones, public.governorates, public.shipping_methods, public.shipping_rates,
  public.store_settings
to anon, authenticated;

-- Admin reads everything (policies require is_admin()). rate_limits stays server-only.
grant select on
  public.admin_users, public.audit_logs, public.orders, public.order_items, public.order_events,
  public.payments, public.webhook_events, public.inventory_movements, public.coupons,
  public.coupon_products, public.coupon_collections, public.coupon_redemptions, public.media_assets
to authenticated;

-- The only API writes: settings and admin users, gated by role below.
grant insert, update, delete on public.store_settings, public.admin_users to authenticated;

-- ── Enable RLS on every table in public ────────────────────────────────
do $$
declare t text;
begin
  for t in select tablename from pg_tables where schemaname = 'public' loop
    execute format('alter table public.%I enable row level security', t);
  end loop;
end $$;

-- ── Public read policies ───────────────────────────────────────────────
create policy "public reads categories" on public.categories for select to anon, authenticated using (true);
create policy "public reads size guides" on public.size_guides for select to anon, authenticated using (true);

create policy "public reads published products" on public.products for select to anon, authenticated
  using (status = 'published');
create policy "public reads variants of published products" on public.product_variants for select to anon, authenticated
  using (active and exists (select 1 from public.products p where p.id = product_id and p.status = 'published'));
create policy "public reads images of published products" on public.product_images for select to anon, authenticated
  using (exists (select 1 from public.products p where p.id = product_id and p.status = 'published'));
create policy "public reads categories of published products" on public.product_categories for select to anon, authenticated
  using (exists (select 1 from public.products p where p.id = product_id and p.status = 'published'));

create policy "public reads published collections" on public.collections for select to anon, authenticated
  using (status = 'published');
create policy "public reads published collection products" on public.collection_products for select to anon, authenticated
  using (exists (select 1 from public.collections c where c.id = collection_id and c.status = 'published')
     and exists (select 1 from public.products p where p.id = product_id and p.status = 'published'));

create policy "public reads published lookbooks" on public.lookbooks for select to anon, authenticated
  using (status = 'published');
create policy "public reads published lookbook images" on public.lookbook_images for select to anon, authenticated
  using (exists (select 1 from public.lookbooks l where l.id = lookbook_id and l.status = 'published'));
create policy "public reads published lookbook products" on public.lookbook_products for select to anon, authenticated
  using (exists (select 1 from public.lookbooks l where l.id = lookbook_id and l.status = 'published')
     and exists (select 1 from public.products p where p.id = product_id and p.status = 'published'));

create policy "public reads visible homepage sections" on public.homepage_sections for select to anon, authenticated
  using (visible);

create policy "public reads shipping zones" on public.shipping_zones for select to anon, authenticated using (true);
create policy "public reads governorates" on public.governorates for select to anon, authenticated using (true);
create policy "public reads active shipping methods" on public.shipping_methods for select to anon, authenticated using (active);
create policy "public reads shipping rates" on public.shipping_rates for select to anon, authenticated using (true);

-- shortcut: a row filter replaces PLAN.md §9's public_settings view (same effect, one less object);
-- 'payments' and 'analytics.*' stay admin-only.
create policy "public reads public settings" on public.store_settings for select to anon, authenticated
  using (key in ('store', 'announcement', 'footer', 'seo_defaults'));

-- ── Admin read policies (drafts, orders, ledgers, …) ───────────────────
do $$
declare t text;
begin
  foreach t in array array[
    'admin_users','audit_logs','categories','size_guides','products','product_variants','product_images',
    'product_categories','collections','collection_products','lookbooks','lookbook_images','lookbook_products',
    'homepage_sections','shipping_zones','governorates','shipping_methods','shipping_rates','store_settings',
    'orders','order_items','order_events','payments','webhook_events','inventory_movements','coupons',
    'coupon_products','coupon_collections','coupon_redemptions','media_assets'] loop
    execute format('create policy "admins read all" on public.%I for select to authenticated using ((select private.is_admin()))', t);
  end loop;
end $$;

-- ── Owner-only writes ──────────────────────────────────────────────────
-- Staff may edit store/content settings, never payments or analytics.
create policy "admins write settings by role" on public.store_settings for insert to authenticated
  with check ((select private.has_admin_role('owner'))
           or ((select private.is_admin()) and key <> 'payments' and key not like 'analytics.%'));
create policy "admins update settings by role" on public.store_settings for update to authenticated
  using ((select private.has_admin_role('owner'))
      or ((select private.is_admin()) and key <> 'payments' and key not like 'analytics.%'))
  with check ((select private.has_admin_role('owner'))
           or ((select private.is_admin()) and key <> 'payments' and key not like 'analytics.%'));
create policy "owners delete settings" on public.store_settings for delete to authenticated
  using ((select private.has_admin_role('owner')));

create policy "owners insert admin users" on public.admin_users for insert to authenticated
  with check ((select private.has_admin_role('owner')));
create policy "owners update admin users" on public.admin_users for update to authenticated
  using ((select private.has_admin_role('owner'))) with check ((select private.has_admin_role('owner')));
create policy "owners delete admin users" on public.admin_users for delete to authenticated
  using ((select private.has_admin_role('owner')));
