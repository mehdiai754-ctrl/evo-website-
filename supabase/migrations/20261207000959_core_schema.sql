-- EVO core schema (PLAN.md §7). Money is integer millimes (1 TND = 1000), never floats.
create extension if not exists citext with schema extensions;
create extension if not exists pg_trgm with schema extensions;

-- Not exposed through the Data API: holds helpers used by triggers and RLS policies.
create schema if not exists private;

-- ── Enums ──────────────────────────────────────────────────────────────
create type public.admin_role as enum ('owner', 'staff');
create type public.publish_status as enum ('draft', 'published', 'archived');
create type public.movement_reason as enum ('opening', 'order', 'order_cancel', 'restock', 'adjustment', 'return', 'correction', 'payment_expired');
create type public.fulfilment_status as enum ('pending_confirmation', 'confirmed', 'processing', 'shipped', 'delivered', 'cancelled', 'returned');
create type public.payment_status as enum ('unpaid', 'pending', 'paid', 'failed', 'refunded', 'partially_refunded');
create type public.payment_method as enum ('cod', 'konnect');
create type public.order_event_type as enum ('status_change', 'payment', 'note', 'refund', 'system');
create type public.payment_kind as enum ('charge', 'refund');
create type public.payment_record_status as enum ('pending', 'succeeded', 'failed', 'cancelled', 'expired');
create type public.coupon_type as enum ('percent', 'fixed', 'free_shipping');
create type public.coupon_eligibility as enum ('all', 'first_order');
create type public.coupon_product_mode as enum ('include', 'exclude');
create type public.redemption_status as enum ('active', 'restored');
create type public.lookbook_kind as enum ('lookbook', 'campaign', 'editorial');
create type public.homepage_section_type as enum ('hero', 'featured_collections', 'product_rail', 'editorial', 'brand_story', 'lookbook_preview', 'banner');

create function private.set_updated_at() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end $$;

-- ── Administration ─────────────────────────────────────────────────────
create table public.admin_users (
  user_id uuid primary key references auth.users (id) on delete cascade,
  role public.admin_role not null default 'staff',
  display_name text not null default '',
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid references public.admin_users (user_id) on delete set null,
  action text not null,
  entity_type text not null,
  entity_id uuid,
  before jsonb,
  after jsonb,
  created_at timestamptz not null default now()
);
create index audit_logs_entity_idx on public.audit_logs (entity_type, entity_id);
create index audit_logs_actor_idx on public.audit_logs (actor_id);

-- ── Catalogue ──────────────────────────────────────────────────────────
create table public.categories (
  id uuid primary key default gen_random_uuid(),
  slug extensions.citext not null unique,
  name text not null,
  parent_id uuid references public.categories (id) on delete set null,
  position int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index categories_parent_idx on public.categories (parent_id);

create table public.size_guides (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  "table" jsonb not null default '{"columns":[],"rows":[]}',
  notes text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.products (
  id uuid primary key default gen_random_uuid(),
  slug extensions.citext not null unique,
  name text not null,
  description text not null default '',
  fabric text not null default '',
  care text not null default '',
  specs jsonb not null default '[]',
  shipping_note text not null default '',
  price_millimes int not null check (price_millimes >= 0),
  sale_price_millimes int check (sale_price_millimes >= 0 and sale_price_millimes < price_millimes),
  status public.publish_status not null default 'draft',
  size_guide_id uuid references public.size_guides (id) on delete set null,
  seo_title text,
  seo_description text,
  published_at timestamptz,
  search tsvector generated always as (to_tsvector('english', name || ' ' || coalesce(description, ''))) stored,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index products_search_idx on public.products using gin (search);
create index products_name_trgm_idx on public.products using gin (name extensions.gin_trgm_ops);
create index products_status_published_idx on public.products (status, published_at desc);
create index products_size_guide_idx on public.products (size_guide_id);

create table public.product_variants (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products (id) on delete cascade,
  sku extensions.citext not null unique,
  color_name text not null,
  color_hex text not null check (color_hex ~ '^#[0-9A-Fa-f]{6}$'),
  size text not null,
  position int not null default 0,
  stock_on_hand int not null default 0 check (stock_on_hand >= 0),
  low_stock_threshold int not null default 3 check (low_stock_threshold >= 0),
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (product_id, color_name, size)
);

create table public.product_images (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products (id) on delete cascade,
  storage_path text not null,
  alt text not null default '',
  color_name text,
  position int not null default 0,
  width int check (width > 0),
  height int check (height > 0),
  created_at timestamptz not null default now()
);
create index product_images_product_idx on public.product_images (product_id, position);

create table public.product_categories (
  product_id uuid not null references public.products (id) on delete cascade,
  category_id uuid not null references public.categories (id) on delete cascade,
  primary key (product_id, category_id)
);
create index product_categories_category_idx on public.product_categories (category_id);

create table public.collections (
  id uuid primary key default gen_random_uuid(),
  slug extensions.citext not null unique,
  name text not null,
  description text not null default '',
  image_path text,
  status public.publish_status not null default 'draft',
  position int not null default 0,
  seo_title text,
  seo_description text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.collection_products (
  collection_id uuid not null references public.collections (id) on delete cascade,
  product_id uuid not null references public.products (id) on delete cascade,
  position int not null default 0,
  primary key (collection_id, product_id)
);
create index collection_products_product_idx on public.collection_products (product_id);

-- ── Shipping ───────────────────────────────────────────────────────────
create table public.shipping_zones (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  position int not null default 0
);

create table public.governorates (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  zone_id uuid not null references public.shipping_zones (id) on delete restrict
);
create index governorates_zone_idx on public.governorates (zone_id);

create table public.shipping_methods (
  id uuid primary key default gen_random_uuid(),
  code extensions.citext not null unique,
  name text not null,
  active boolean not null default true,
  position int not null default 0
);

create table public.shipping_rates (
  id uuid primary key default gen_random_uuid(),
  zone_id uuid not null references public.shipping_zones (id) on delete cascade,
  method_id uuid not null references public.shipping_methods (id) on delete cascade,
  rate_millimes int not null check (rate_millimes >= 0),
  free_threshold_millimes int check (free_threshold_millimes >= 0),
  eta_text text not null default '',
  unique (zone_id, method_id)
);
create index shipping_rates_method_idx on public.shipping_rates (method_id);

-- ── Commerce ───────────────────────────────────────────────────────────
create table public.orders (
  id uuid primary key default gen_random_uuid(),
  reference text not null unique check (reference ~ '^EVO-[A-Z0-9]{8}$'),
  checkout_token uuid not null unique,
  access_token_hash text not null,
  fulfilment_status public.fulfilment_status not null default 'pending_confirmation',
  payment_status public.payment_status not null default 'unpaid',
  payment_method public.payment_method not null,
  customer_name text not null,
  phone text not null,
  phone_normalized text not null check (phone_normalized ~ '^\+216[0-9]{8}$'),
  email text,
  governorate_id uuid not null references public.governorates (id) on delete restrict,
  city text not null,
  address_line text not null,
  delivery_notes text,
  shipping_method_id uuid references public.shipping_methods (id) on delete set null,
  subtotal_millimes int not null check (subtotal_millimes >= 0),
  discount_millimes int not null default 0 check (discount_millimes >= 0),
  shipping_millimes int not null default 0 check (shipping_millimes >= 0),
  tax_included_millimes int not null default 0 check (tax_included_millimes >= 0),
  total_millimes int not null check (total_millimes >= 0),
  refunded_millimes int not null default 0 check (refunded_millimes >= 0 and refunded_millimes <= total_millimes),
  coupon_code extensions.citext,
  terms_accepted_at timestamptz not null,
  payment_expires_at timestamptz,
  purchase_tracked_at timestamptz,
  placed_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (total_millimes = subtotal_millimes - discount_millimes + shipping_millimes)
);
create index orders_placed_at_idx on public.orders (placed_at desc);
create index orders_fulfilment_idx on public.orders (fulfilment_status);
create index orders_payment_status_idx on public.orders (payment_status);
create index orders_payment_method_idx on public.orders (payment_method);
create index orders_phone_idx on public.orders (phone_normalized);
create index orders_governorate_idx on public.orders (governorate_id);
create index orders_shipping_method_idx on public.orders (shipping_method_id);

create table public.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders (id) on delete cascade,
  variant_id uuid references public.product_variants (id) on delete set null,
  -- Snapshot: the order stays readable after the product changes or is deleted.
  product_id uuid,
  product_name text not null,
  sku text not null,
  color_name text not null,
  size text not null,
  image_path text,
  unit_price_millimes int not null check (unit_price_millimes >= 0),
  quantity int not null check (quantity > 0),
  discount_millimes int not null default 0 check (discount_millimes >= 0),
  line_total_millimes int not null check (line_total_millimes >= 0)
);
create index order_items_order_idx on public.order_items (order_id);
create index order_items_variant_idx on public.order_items (variant_id);

create table public.order_events (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders (id) on delete cascade,
  type public.order_event_type not null,
  from_status text,
  to_status text,
  note text,
  actor_id uuid references public.admin_users (user_id) on delete set null,
  created_at timestamptz not null default now()
);
create index order_events_order_idx on public.order_events (order_id, created_at);
create index order_events_actor_idx on public.order_events (actor_id);

create table public.payments (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders (id) on delete cascade,
  provider public.payment_method not null,
  kind public.payment_kind not null default 'charge',
  status public.payment_record_status not null default 'pending',
  amount_millimes int not null check (amount_millimes >= 0),
  provider_ref text,
  raw jsonb,
  collected_by uuid references public.admin_users (user_id) on delete set null,
  occurred_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  unique (provider, provider_ref)
);
create index payments_order_idx on public.payments (order_id);
create index payments_collected_by_idx on public.payments (collected_by);

create table public.webhook_events (
  id uuid primary key default gen_random_uuid(),
  provider public.payment_method not null,
  event_key text not null,
  received_at timestamptz not null default now(),
  processed_at timestamptz,
  result text,
  unique (provider, event_key)
);

-- ── Inventory (append-only ledger) ─────────────────────────────────────
create table public.inventory_movements (
  id uuid primary key default gen_random_uuid(),
  variant_id uuid not null references public.product_variants (id) on delete cascade,
  delta int not null,
  stock_after int not null check (stock_after >= 0),
  reason public.movement_reason not null,
  order_id uuid references public.orders (id) on delete set null,
  actor_id uuid references public.admin_users (user_id) on delete set null,
  note text not null default '',
  created_at timestamptz not null default now()
);
create index inventory_movements_variant_idx on public.inventory_movements (variant_id, created_at desc);
create index inventory_movements_order_idx on public.inventory_movements (order_id);
create index inventory_movements_actor_idx on public.inventory_movements (actor_id);

-- ── Promo ──────────────────────────────────────────────────────────────
create table public.coupons (
  id uuid primary key default gen_random_uuid(),
  code extensions.citext not null unique,
  description text not null default '',
  type public.coupon_type not null,
  -- percent: basis points (1000 = 10%); fixed: millimes; free_shipping: 0
  value int not null check (value >= 0),
  starts_at timestamptz not null default now(),
  ends_at timestamptz,
  min_subtotal_millimes int not null default 0 check (min_subtotal_millimes >= 0),
  max_discount_millimes int check (max_discount_millimes >= 0),
  usage_limit int check (usage_limit > 0),
  per_customer_limit int check (per_customer_limit > 0),
  eligibility public.coupon_eligibility not null default 'all',
  active boolean not null default true,
  restore_on_cancel boolean not null default true,
  restore_on_refund boolean not null default false,
  uses_count int not null default 0 check (uses_count >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (type <> 'percent' or value <= 10000),
  check (ends_at is null or ends_at > starts_at)
);

create table public.coupon_products (
  coupon_id uuid not null references public.coupons (id) on delete cascade,
  product_id uuid not null references public.products (id) on delete cascade,
  mode public.coupon_product_mode not null default 'include',
  primary key (coupon_id, product_id)
);
create index coupon_products_product_idx on public.coupon_products (product_id);

create table public.coupon_collections (
  coupon_id uuid not null references public.coupons (id) on delete cascade,
  collection_id uuid not null references public.collections (id) on delete cascade,
  primary key (coupon_id, collection_id)
);
create index coupon_collections_collection_idx on public.coupon_collections (collection_id);

create table public.coupon_redemptions (
  id uuid primary key default gen_random_uuid(),
  coupon_id uuid not null references public.coupons (id) on delete restrict,
  order_id uuid not null unique references public.orders (id) on delete cascade,
  phone_normalized text not null,
  discount_millimes int not null check (discount_millimes >= 0),
  status public.redemption_status not null default 'active',
  created_at timestamptz not null default now()
);
create index coupon_redemptions_active_idx on public.coupon_redemptions (coupon_id, phone_normalized) where status = 'active';

-- ── Content and settings ───────────────────────────────────────────────
create table public.lookbooks (
  id uuid primary key default gen_random_uuid(),
  kind public.lookbook_kind not null default 'lookbook',
  slug extensions.citext not null unique,
  title text not null,
  intro text not null default '',
  body text not null default '',
  cover_path text,
  status public.publish_status not null default 'draft',
  position int not null default 0,
  published_at timestamptz,
  seo_title text,
  seo_description text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.lookbook_images (
  id uuid primary key default gen_random_uuid(),
  lookbook_id uuid not null references public.lookbooks (id) on delete cascade,
  storage_path text not null,
  alt text not null default '',
  caption text not null default '',
  position int not null default 0
);
create index lookbook_images_lookbook_idx on public.lookbook_images (lookbook_id, position);

create table public.lookbook_products (
  lookbook_id uuid not null references public.lookbooks (id) on delete cascade,
  product_id uuid not null references public.products (id) on delete cascade,
  position int not null default 0,
  primary key (lookbook_id, product_id)
);
create index lookbook_products_product_idx on public.lookbook_products (product_id);

create table public.homepage_sections (
  id uuid primary key default gen_random_uuid(),
  type public.homepage_section_type not null,
  position int not null default 0,
  visible boolean not null default true,
  -- Shape is validated per type by the app's Zod schemas on save and on read.
  content jsonb not null default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index homepage_sections_position_idx on public.homepage_sections (position);

create table public.store_settings (
  key text primary key,
  value jsonb not null,
  updated_at timestamptz not null default now()
);

create table public.media_assets (
  id uuid primary key default gen_random_uuid(),
  bucket text not null,
  path text not null unique,
  mime text not null,
  size_bytes int not null check (size_bytes > 0),
  width int,
  height int,
  alt text not null default '',
  folder text not null default '',
  uploaded_by uuid references public.admin_users (user_id) on delete set null,
  created_at timestamptz not null default now()
);
create index media_assets_uploaded_by_idx on public.media_assets (uploaded_by);

create table public.rate_limits (
  key text not null,
  window_start timestamptz not null,
  count int not null default 0,
  primary key (key, window_start)
);

-- updated_at triggers
do $$
declare t text;
begin
  foreach t in array array['admin_users','categories','size_guides','products','product_variants','collections',
                           'orders','coupons','lookbooks','homepage_sections','store_settings'] loop
    execute format('create trigger set_updated_at before update on public.%I for each row execute function private.set_updated_at()', t);
  end loop;
end $$;
