// Playwright globalSetup and globalTeardown: e2e writes to the local Supabase database, so each run removes what runs leave behind
// (test products, collections, lookbooks, uploads, orders) and puts sold stock back through the ledger. Local stack only.
import { createClient } from "@supabase/supabase-js";
import postgres from "postgres";
import { ACCOUNTS } from "./accounts";
import { removeDemoCatalog } from "./demo-catalog";

/** e2e writes test data and creates logins whose passwords are committed (accounts.ts): never against a hosted project. */
export function assertLocalStack() {
  for (const name of ["DATABASE_URL", "NEXT_PUBLIC_SUPABASE_URL"]) {
    let host = "";
    try { host = new URL(process.env[name] ?? "").hostname; } catch {}
    if (!["127.0.0.1", "localhost", "[::1]"].includes(host)) throw new Error(`e2e refuses to run: ${name} is not the local stack.`);
  }
}

const E2E_CUSTOMERS = ["Amira Trabelsi", "Admin Walkthrough", "Integration Test"];

export default async function cleanup() {
  try { process.loadEnvFile(".env.local"); } catch {}
  const { DATABASE_URL, NEXT_PUBLIC_SUPABASE_URL: url, SUPABASE_SECRET_KEY: key, REVALIDATE_SECRET } = process.env;
  if (!DATABASE_URL || !url || !key) throw new Error("e2e cleanup needs DATABASE_URL, NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SECRET_KEY (.env.local).");
  assertLocalStack();

  const sql = postgres(DATABASE_URL, { prepare: false });
  const uploads = await sql.begin(async (tx) => {
    const orders = tx`select id from public.orders where customer_name in ${tx(E2E_CUSTOMERS)}`;
    // Stock sold to e2e orders goes back, one ledger movement per variant (cancelled orders already put theirs back).
    await tx`with sold as (
        select variant_id, sum(quantity)::int as q from public.order_items where order_id in
          (select id from public.orders where customer_name in ${tx(E2E_CUSTOMERS)} and fulfilment_status <> 'cancelled') and variant_id is not null group by variant_id),
      moved as (update public.product_variants v set stock_on_hand = v.stock_on_hand + sold.q from sold where v.id = sold.variant_id returning v.id, sold.q, v.stock_on_hand)
      insert into public.inventory_movements (variant_id, delta, stock_after, reason, note) select id, q, stock_on_hand, 'order_cancel', 'e2e cleanup' from moved`;
    await tx`update public.coupons c set uses_count = greatest(c.uses_count - r.n, 0)
      from (select coupon_id, count(*)::int as n from public.coupon_redemptions where order_id in (${orders}) and status = 'active' group by coupon_id) r where c.id = r.coupon_id`;
    await tx`delete from public.coupon_redemptions where order_id in (${orders})`;
    await tx`delete from public.orders where customer_name in ${tx(E2E_CUSTOMERS)}`;
    await tx`delete from public.rate_limits`;
    // analytics.spec switches Pixel/GA4 on with fake IDs; never touch real ones.
    // Reset to the seed values (re-creating missing rows: pgTAP needs them), but only rows still holding the e2e fake IDs.
    await tx`insert into public.store_settings (key, value) values
        ('analytics.meta', '{"enabled":false,"pixelId":""}'::jsonb), ('analytics.ga4', '{"enabled":false,"measurementId":""}'::jsonb)
      on conflict (key) do update set value = excluded.value
      where public.store_settings.value->>'pixelId' = '1234567890123456' or public.store_settings.value->>'measurementId' = 'G-E2ETEST1'`; // every e2e request comes from one IP; back-to-back runs would hit the checkout limits
    await tx`delete from public.coupons where code ~ '^E2E' and not exists (select 1 from public.coupon_redemptions r where r.coupon_id = coupons.id)`;
    await tx`delete from public.products where name ~ '^(Demo Hoodie|Ledger Tee) [0-9]+'`;
    await removeDemoCatalog(tx); // setup.ts loads a fresh copy before each run
    await tx`delete from public.collections where name ~ '^Capsule [0-9]+$'`;
    await tx`delete from public.lookbooks where title ~ '^Spring [0-9]+$'`;
    // The homepage editor test hides Brand story and retitles the hero; a failed run would leave them so (seed: all visible, "Nightshift").
    await tx`update public.homepage_sections set visible = true where not visible`;
    await tx`update public.homepage_sections set content = jsonb_set(content, '{title}', '"Nightshift"') where type = 'hero' and content->>'title' <> 'Nightshift'`;
    return tx<{ id: string; bucket: string; path: string }[]>`delete from public.media_assets where uploaded_by in
      (select id from auth.users where email in ${tx(Object.values(ACCOUNTS).map((a) => a.email))}) returning id, bucket, path`;
  });
  await sql.end();

  const storage = createClient(url, key, { auth: { persistSession: false } }).storage;
  for (const bucket of new Set(uploads.map((u) => u.bucket))) await storage.from(bucket).remove(uploads.filter((u) => u.bucket === bucket).map((u) => u.path));

  await revalidate(REVALIDATE_SECRET);
}

/** A running server still has the removed rows cached. */
export const revalidate = (secret = process.env.REVALIDATE_SECRET) =>
  fetch("http://localhost:3000/api/revalidate", { method: "POST", headers: { "x-revalidate-secret": secret ?? "" } }).catch(() => {});
