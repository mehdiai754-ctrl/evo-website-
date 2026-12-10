// B3 data layer against the local stack (npx supabase start, .env.local). Run: npm run test:integration
import { randomUUID } from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import { eq, sql } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { db } from "@/server/db";
import * as t from "@/server/db/schema";
import { adjustStock, getAdminProduct, getSizeGuide, saveFitChart, saveProduct, setProductStatus } from "@/server/data/supabase/admin";
import { placeOrder, quoteCart } from "@/server/data/supabase/checkout";
import { sniffMedia } from "@/server/data/supabase/media";
import { readGovernorates, readProducts } from "@/server/data/supabase/read";
import { productFormSchema } from "@/lib/validation/catalog";

const service = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SECRET_KEY!, { auth: { persistSession: false } });
const run = Date.now().toString().slice(-7);
let actor = "", productId = "", governorateId = "";

const form = (over: Record<string, unknown> = {}) => productFormSchema.parse({
  name: `Ledger Tee ${run}`, category: "Tops", description: "Integration test product.", price: "100", status: "draft",
  variants: JSON.stringify([
    { sku: `IT-${run}-S`, colorName: "Black", colorHex: "#000000", size: "S", stockOnHand: 5, lowStockThreshold: 1, active: true },
    { sku: `IT-${run}-M`, colorName: "Black", colorHex: "#000000", size: "M", stockOnHand: 0, lowStockThreshold: 1, active: true },
  ]),
  images: "[]", ...over,
});
const movements = async (variantId: string) =>
  db.select({ delta: t.inventoryMovements.delta, reason: t.inventoryMovements.reason }).from(t.inventoryMovements)
    .where(eq(t.inventoryMovements.variantId, variantId)).orderBy(t.inventoryMovements.createdAt);
const order = (variantId: string, quantity: number, checkoutToken = randomUUID()) => placeOrder({
  checkoutToken, customerName: "Integration Test", phone: "+21698765432", governorateId, city: "Tunis", addressLine: "1 Rue de Test",
  paymentMethod: "cod", lines: [{ variantId, quantity }],
});

beforeAll(async () => {
  const { data, error } = await service.auth.admin.createUser({ email: `catalog-${run}@evo.test`, password: "integration-test-pass", email_confirm: true });
  if (error) throw error;
  actor = data.user.id;
  await db.insert(t.adminUsers).values({ userId: actor, role: "staff", displayName: "Catalog test" });
  governorateId = (await readGovernorates())[0].id;
});

afterAll(async () => {
  if (productId) await db.delete(t.products).where(eq(t.products.id, productId)); // variants, images and movements cascade; orders keep their snapshot
  await service.auth.admin.deleteUser(actor);
});

describe("admin catalogue writes", () => {
  it("creates a draft product hidden from the storefront, with opening stock in the ledger", async () => {
    const r = await saveProduct(null, form(), actor);
    expect(r.ok).toBe(true);
    productId = r.ok ? r.id : "";
    expect((await readProducts({ published: true })).some((p) => p.id === productId)).toBe(false);
    const p = (await getAdminProduct(productId))!;
    expect(p.variants.map((v) => v.stockOnHand)).toEqual([5, 0]);
    expect(await movements(p.variants[0].id)).toEqual([{ delta: 5, reason: "restock" }]);
    expect(await movements(p.variants[1].id)).toEqual([]); // no movement for a zero change
  });

  it("publishes: the product appears in the storefront read", async () => {
    expect(await setProductStatus(productId, "published", actor)).toMatchObject({ ok: true });
    const live = (await readProducts({ published: true })).find((x) => x.id === productId);
    expect(live).toMatchObject({ name: `Ledger Tee ${run}`, category: "Tops", status: "published" });
  });

  it("form stock edits are corrections; adjustments cannot go negative", async () => {
    const p = (await getAdminProduct(productId))!;
    const variants = p.variants.map((v, i) => ({ ...v, stockOnHand: i === 0 ? 2 : v.stockOnHand }));
    expect(await saveProduct(productId, form({ status: "published", variants: JSON.stringify(variants) }), actor)).toMatchObject({ ok: true });
    expect(await adjustStock({ variantId: p.variants[0].id, delta: -3, reason: "adjustment", note: "" }, actor)).toMatchObject({ ok: false });
    expect(await adjustStock({ variantId: p.variants[0].id, delta: 4, reason: "restock", note: "PO-1" }, actor)).toEqual({ ok: true, stockAfter: 6 });
    expect(await movements(p.variants[0].id)).toEqual([{ delta: 5, reason: "restock" }, { delta: -3, reason: "correction" }, { delta: 4, reason: "restock" }]);
  });

  it("a form opened before a stock change applies only the admin's edit", async () => {
    const p = (await getAdminProduct(productId))!; // stock 6, as the form loads it
    expect(await adjustStock({ variantId: p.variants[0].id, delta: -2, reason: "adjustment", note: "sold meanwhile" }, actor)).toEqual({ ok: true, stockAfter: 4 });
    const variants = p.variants.map((v, i) => ({ ...v, stockLoaded: v.stockOnHand, stockOnHand: i === 0 ? 7 : v.stockOnHand }));
    expect(await saveProduct(productId, form({ status: "published", variants: JSON.stringify(variants) }), actor)).toMatchObject({ ok: true });
    expect((await getAdminProduct(productId))!.variants[0].stockOnHand).toBe(5); // 4 + the admin's +1, not the stale 7
    await adjustStock({ variantId: p.variants[0].id, delta: 1, reason: "restock", note: "" }, actor); // back to 6 for the checkout tests
  });

  it("rejects a slug or SKU used by another product", async () => {
    expect(await saveProduct(null, form({ slug: "oval-logo-tee" }), actor)).toMatchObject({ ok: false, field: "slug" });
    const clash = await saveProduct(null, form({ slug: `other-${run}`, variants: JSON.stringify([{ sku: `IT-${run}-S`, colorName: "Red", colorHex: "#FF0000", size: "S", stockOnHand: 0, lowStockThreshold: 1, active: true }]) }), actor);
    expect(clash).toMatchObject({ ok: false, field: "variants" });
  });

  it("writes an audit log for every save", async () => {
    const logs = await db.select({ action: t.auditLogs.action }).from(t.auditLogs).where(eq(t.auditLogs.entityId, productId));
    expect(logs.map((l) => l.action).sort()).toEqual(["product.create", "product.status", "product.update", "product.update"]);
  });
});

describe("checkout on database ids", () => {
  it("prices from the database and caps at stock", async () => {
    const v = (await getAdminProduct(productId))!.variants[0];
    const q = await quoteCart({ lines: [{ variantId: v.id, quantity: 99 }, { variantId: "p01-black-m", quantity: 1 }], governorateId });
    expect(q.lines).toMatchObject([{ variantId: v.id, quantity: 6, unitPriceMillimes: 100_000 }]);
    expect(q.notices).toHaveLength(2); // stock cap + the old sample-data id
    expect(q.shippingMillimes).not.toBeNull();
  });

  it("an order moves stock through the ledger; a double submit makes one order", async () => {
    const v = (await getAdminProduct(productId))!.variants[0];
    const token = randomUUID();
    const [a, b] = await Promise.all([order(v.id, 2, token), order(v.id, 2, token)]);
    expect(a).toMatchObject({ ok: true });
    expect(b).toEqual(a);
    expect((await db.select().from(t.orders).where(eq(t.orders.checkoutToken, token))).length).toBe(1);
    expect((await getAdminProduct(productId))!.variants[0].stockOnHand).toBe(4);
    expect((await movements(v.id)).at(-1)).toEqual({ delta: -2, reason: "order" });
  });

  it("concurrent orders for the last units never oversell", async () => {
    const v = (await getAdminProduct(productId))!.variants[0]; // 4 left
    const results = await Promise.all([order(v.id, 3), order(v.id, 3), order(v.id, 3)]);
    expect(results.filter((r) => r.ok)).toHaveLength(1);
    expect((await getAdminProduct(productId))!.variants[0].stockOnHand).toBe(1);
  });
});

it("ledger explains every unit on hand, for every variant", async () => {
  const drift = await db.execute(sql`select v.sku, v.stock_on_hand, coalesce(sum(m.delta), 0)::int as ledger from public.product_variants v
    left join public.inventory_movements m on m.variant_id = v.id group by v.id having v.stock_on_hand <> coalesce(sum(m.delta), 0)`);
  expect(drift).toEqual([]);
});

it("sniffs image types from bytes, never SVG or text", () => {
  expect(sniffMedia(new Uint8Array([0xff, 0xd8, 0xff, 0xe0]))?.mime).toBe("image/jpeg");
  expect(sniffMedia(new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a]))?.mime).toBe("image/png");
  expect(sniffMedia(new TextEncoder().encode("RIFF\0\0\0\0WEBPVP8 "))?.mime).toBe("image/webp");
  expect(sniffMedia(new TextEncoder().encode("\0\0\0\x1cftypavif"))?.mime).toBe("image/avif");
  expect(sniffMedia(new TextEncoder().encode("\0\0\0\x20ftypisom"))?.mime).toBe("video/mp4");
  expect(sniffMedia(new Uint8Array([0x1a, 0x45, 0xdf, 0xa3]))?.mime).toBe("video/webm");
  expect(sniffMedia(new TextEncoder().encode("\0\0\0\x18ftypheic"))).toBeNull();
  expect(sniffMedia(new TextEncoder().encode("<svg onload=alert(1)>"))).toBeNull();
});

it("saves, reads back and removes a fit chart (B9), with an audit row", async () => {
  const [g] = await db.insert(t.sizeGuides).values({ name: `Fit test ${run}` }).returning({ id: t.sizeGuides.id });
  try {
    const chart = { category: "tee" as const, fit: "oversized" as const, stretch: "low" as const, sizes: [{ size: "S", measures: { chest: 120, shoulders: 54 } }] };
    expect(await saveFitChart(g.id, chart, actor)).toEqual({ ok: true, id: g.id });
    expect((await getSizeGuide(g.id))?.fitChart).toEqual(chart);
    expect(await saveFitChart(g.id, null, actor)).toEqual({ ok: true, id: g.id });
    expect((await getSizeGuide(g.id))?.fitChart).toBeNull();
    const logs = await db.select({ action: t.auditLogs.action }).from(t.auditLogs).where(eq(t.auditLogs.entityId, g.id));
    expect(logs.map((l) => l.action)).toEqual(["size_guide.fit_chart", "size_guide.fit_chart"]);
    // A stored chart that no longer validates reads as "no chart" and is flagged for the admin.
    await db.update(t.sizeGuides).set({ fitChart: { category: "tee" } }).where(eq(t.sizeGuides.id, g.id));
    expect(await getSizeGuide(g.id)).toMatchObject({ fitChart: null, hasInvalidChart: true });
    expect(await saveFitChart(randomUUID(), null, actor)).toMatchObject({ ok: false });
  } finally {
    await db.delete(t.auditLogs).where(eq(t.auditLogs.entityId, g.id));
    await db.delete(t.sizeGuides).where(eq(t.sizeGuides.id, g.id));
  }
});
