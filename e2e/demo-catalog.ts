// Test catalogue: the 24 demo products of supabase/seed.sql (fixed ids, sold-out sizes, sale prices, fit charts, a no-size bag).
// e2e and integration runs load them first and remove them after, so the store's real products are never test data.
import { readFileSync } from "node:fs";
import type { Sql, TransactionSql } from "postgres";

const TABLES = ["products", "product_categories", "product_variants", "product_images", "inventory_movements", "collection_products", "lookbook_products"];
const seed = readFileSync("supabase/seed.sql", "utf8").split(/;\r?\n\r?\n/);
const STATEMENTS = TABLES.map((t) => {
  const s = seed.find((x) => x.startsWith(`insert into public.${t} (`));
  if (!s) throw new Error(`supabase/seed.sql has no insert into ${t}.`);
  return s;
});
const IDS = [...STATEMENTS[0].matchAll(/^\s+\('([0-9a-f-]{36})'/gm)].map((m) => m[1]);
if (IDS.length === 0) throw new Error("No demo product ids found in supabase/seed.sql.");

/** Deletes the demo products; variants, images, stock moves and collection links cascade, orders keep their snapshot. */
export async function removeDemoCatalog(sql: Sql | TransactionSql) {
  await sql`delete from public.products where id in ${sql(IDS)}`;
}

/** Fresh demo products with seed stock, and seed orders linked to their variants again. */
export async function loadDemoCatalog(sql: Sql) {
  await sql.begin(async (tx) => {
    await removeDemoCatalog(tx);
    for (const s of STATEMENTS) await tx.unsafe(s);
    await tx`update public.order_items oi set variant_id = v.id from public.product_variants v where oi.variant_id is null and v.sku = oi.sku`;
  });
}
