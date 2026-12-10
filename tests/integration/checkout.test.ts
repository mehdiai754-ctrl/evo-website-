// B4 checkout guarantees against the local stack (npx supabase start, .env.local). Run: npm run test:integration
// Oversell and double submit are covered in catalog.test.ts; this file covers coupons, lock order, order events and rate limits.
import { randomUUID } from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import { eq, inArray } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { db } from "@/server/db";
import * as t from "@/server/db/schema";
import { getAdminProduct, saveProduct, setProductStatus } from "@/server/data/supabase/admin";
import { claimPurchaseTracking, getOrderForConfirmation, placeOrder, rateLimit } from "@/server/data/supabase/checkout";
import { readGovernorates } from "@/server/data/supabase/read";
import { productFormSchema } from "@/lib/validation/catalog";

const service = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SECRET_KEY!, { auth: { persistSession: false } });
const run = Date.now().toString().slice(-7);
let actor = "", productId = "", governorateId = "", a = "", b = "";
const couponIds: string[] = [];
const phones = new Set<string>();

const phone = () => { const p = `+2169${String(Math.floor(Math.random() * 1e7)).padStart(7, "0")}`; phones.add(p); return p; };
const order = (lines: { variantId: string; quantity: number }[], o: { phone?: string; promoCode?: string } = {}) => placeOrder({
  checkoutToken: randomUUID(), customerName: "Integration Test", phone: o.phone ?? phone(), governorateId, city: "Tunis",
  addressLine: "1 Rue de Test", paymentMethod: "cod", lines, promoCode: o.promoCode,
});
const coupon = async (over: Partial<typeof t.coupons.$inferInsert>) => {
  const code = `IT${run}${couponIds.length}`;
  const [c] = await db.insert(t.coupons).values({ code, type: "fixed", value: 5000, ...over }).returning({ id: t.coupons.id });
  couponIds.push(c.id);
  return { id: c.id, code };
};
const redemptions = async (couponId: string) => db.select().from(t.couponRedemptions).where(eq(t.couponRedemptions.couponId, couponId));

beforeAll(async () => {
  const { data, error } = await service.auth.admin.createUser({ email: `checkout-${run}@evo.test`, password: "integration-test-pass", email_confirm: true });
  if (error) throw error;
  actor = data.user.id;
  await db.insert(t.adminUsers).values({ userId: actor, role: "staff", displayName: "Checkout test" });
  governorateId = (await readGovernorates())[0].id;
  const r = await saveProduct(null, productFormSchema.parse({
    name: `Ledger Tee ${run}`, category: "Tops", description: "Integration test product.", price: "100", status: "draft", images: "[]",
    variants: JSON.stringify(["S", "M"].map((size) => ({ sku: `CO-${run}-${size}`, colorName: "Black", colorHex: "#000000", size, stockOnHand: 50, lowStockThreshold: 1, active: true }))),
  }), actor);
  if (!r.ok) throw new Error(r.error);
  productId = r.id;
  await setProductStatus(productId, "published", actor);
  [a, b] = (await getAdminProduct(productId))!.variants.map((v) => v.id);
});

afterAll(async () => {
  const orders = db.select({ id: t.orders.id }).from(t.orders).where(inArray(t.orders.phoneNormalized, [...phones]));
  await db.delete(t.couponRedemptions).where(inArray(t.couponRedemptions.orderId, orders));
  await db.delete(t.orders).where(inArray(t.orders.phoneNormalized, [...phones]));
  if (couponIds.length) await db.delete(t.coupons).where(inArray(t.coupons.id, couponIds));
  if (productId) await db.delete(t.products).where(eq(t.products.id, productId));
  await service.auth.admin.deleteUser(actor);
});

describe("coupons under concurrency", () => {
  it("a single-use code is redeemed exactly once by concurrent orders", async () => {
    const c = await coupon({ usageLimit: 1 });
    const results = await Promise.all([1, 2, 3].map(() => order([{ variantId: a, quantity: 1 }], { promoCode: c.code })));
    expect(results.filter((r) => r.ok)).toHaveLength(1);
    expect(results.filter((r) => !r.ok).map((r) => !r.ok && r.error)).toEqual(Array(2).fill("This code has reached its usage limit."));
    expect(await redemptions(c.id)).toHaveLength(1);
    const [row] = await db.select({ n: t.coupons.usesCount }).from(t.coupons).where(eq(t.coupons.id, c.id));
    expect(row.n).toBe(1);
  });

  it("a per-customer limit holds when one phone submits twice at once", async () => {
    const c = await coupon({ perCustomerLimit: 1 });
    const p = phone();
    const results = await Promise.all([order([{ variantId: a, quantity: 1 }], { phone: p, promoCode: c.code }), order([{ variantId: b, quantity: 1 }], { phone: p, promoCode: c.code })]);
    expect(results.filter((r) => r.ok)).toHaveLength(1);
    expect(await redemptions(c.id)).toHaveLength(1);
    expect((await order([{ variantId: a, quantity: 1 }], { promoCode: c.code })).ok).toBe(true); // another customer still can
  });

  it("the discount is saved on the order", async () => {
    const c = await coupon({});
    const r = await order([{ variantId: a, quantity: 1 }], { promoCode: c.code });
    expect(r.ok).toBe(true);
    const [o] = await db.select().from(t.orders).where(eq(t.orders.reference, r.ok ? r.reference : ""));
    expect([o.subtotalMillimes, o.discountMillimes, o.couponCode]).toEqual([100000, 5000, c.code]);
  });
});

it("orders sharing variants in opposite order both commit (no deadlock)", async () => {
  const results = await Promise.all(Array.from({ length: 6 }, (_, i) =>
    order(i % 2 ? [{ variantId: a, quantity: 1 }, { variantId: b, quantity: 1 }] : [{ variantId: b, quantity: 1 }, { variantId: a, quantity: 1 }])));
  expect(results.every((r) => r.ok)).toBe(true);
});

it("records a 'placed' event with each order", async () => {
  const r = await order([{ variantId: a, quantity: 1 }]);
  const [o] = await db.select({ id: t.orders.id }).from(t.orders).where(eq(t.orders.reference, r.ok ? r.reference : ""));
  const events = await db.select().from(t.orderEvents).where(eq(t.orderEvents.orderId, o.id));
  expect(events.map((e) => [e.type, e.toStatus])).toEqual([["status_change", "pending_confirmation"]]);
});

it("rate limit allows max hits per window, then refuses", async () => {
  const key = `it:${run}`;
  const hits = [];
  for (let i = 0; i < 6; i++) hits.push(await rateLimit(key, 5, 600));
  expect(hits).toEqual([true, true, true, true, true, false]);
  expect(await rateLimit(`it:${run}:other`, 5, 600)).toBe(true);
  await db.delete(t.rateLimits).where(inArray(t.rateLimits.key, [key, `it:${run}:other`]));
});

it("the Purchase event is claimed exactly once per order, even by concurrent page loads (B7)", async () => {
  const r = await order([{ variantId: a, quantity: 1 }]);
  if (!r.ok) throw new Error(r.error);
  const [o] = await db.select({ id: t.orders.id }).from(t.orders).where(eq(t.orders.reference, r.reference));
  const claims = await Promise.all([1, 2, 3].map(() => claimPurchaseTracking(o.id)));
  expect(claims.filter(Boolean)).toHaveLength(1);
  expect(await claimPurchaseTracking(o.id)).toBe(false);
});

it("the confirmation link stops working after 30 days", async () => {
  const r = await order([{ variantId: a, quantity: 1 }]);
  if (!r.ok) throw new Error(r.error);
  expect(await getOrderForConfirmation(r.reference, r.token)).not.toBeNull();
  await db.update(t.orders).set({ createdAt: new Date(Date.now() - 31 * 864e5).toISOString() }).where(eq(t.orders.reference, r.reference));
  expect(await getOrderForConfirmation(r.reference, r.token)).toBeNull();
});
