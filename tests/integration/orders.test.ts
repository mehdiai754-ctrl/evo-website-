// B5 order management, reports and promo codes against the local stack (npx supabase start, .env.local). Run: npm run test:integration
// "Done when": dashboard figures reconcile with SQL over the same rows, and uncollected COD is excluded from net revenue.
import { randomUUID } from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import { and, eq, inArray, sql } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { db } from "@/server/db";
import * as t from "@/server/db/schema";
import { getAdminProduct, saveProduct, setProductStatus } from "@/server/data/supabase/admin";
import { placeOrder } from "@/server/data/supabase/checkout";
import {
  applyOrderAction, createPromoCode, duplicatePromoCode, getDashboardReport, getOrderById, getPromoStats, listOrderEvents, listOrders, listPayments, updatePromoCode,
} from "@/server/data/supabase/orders";
import { readGovernorates } from "@/server/data/supabase/read";
import { productFormSchema } from "@/lib/validation/catalog";
import { promoFormSchema } from "@/lib/validation/promo";

const service = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SECRET_KEY!, { auth: { persistSession: false } });
const run = Date.now().toString().slice(-7);
let actor = "", productId = "", governorateId = "", variant = "";
const couponIds: string[] = [];
const phones = new Set<string>();

const phone = () => { const p = `+2169${String(Math.floor(Math.random() * 1e7)).padStart(7, "0")}`; phones.add(p); return p; };
async function order(quantity = 1, promoCode?: string) {
  const r = await placeOrder({
    checkoutToken: randomUUID(), customerName: "Integration Test", phone: phone(), governorateId, city: "Tunis",
    addressLine: "1 Rue de Test", paymentMethod: "cod", termsAccepted: true, lines: [{ variantId: variant, quantity }], promoCode,
  });
  if (!r.ok) throw new Error(r.error);
  return (await listOrders({ q: r.reference }))[0];
}
const stock = async () => (await db.select({ s: t.productVariants.stockOnHand }).from(t.productVariants).where(eq(t.productVariants.id, variant)))[0].s;
const act = (id: string, a: Parameters<typeof applyOrderAction>[1]) => applyOrderAction(id, a, actor);
const promo = (code: string, over: Record<string, string> = {}) =>
  promoFormSchema.parse({ code, description: "Integration test", type: "fixed", value: "5", startsAt: "2026-01-01", minSubtotal: "0", active: "on", eligibility: "all", ...over });

beforeAll(async () => {
  const { data, error } = await service.auth.admin.createUser({ email: `orders-${run}@evo.test`, password: "integration-test-pass", email_confirm: true });
  if (error) throw error;
  actor = data.user.id;
  await db.insert(t.adminUsers).values({ userId: actor, role: "owner", displayName: "Orders test" });
  governorateId = (await readGovernorates())[0].id;
  const r = await saveProduct(null, productFormSchema.parse({
    name: `Ledger Tee ${run}`, category: "Tops", description: "Integration test product.", price: "100", status: "draft", images: "[]",
    variants: JSON.stringify([{ sku: `OR-${run}-M`, colorName: "Black", colorHex: "#000000", size: "M", stockOnHand: 50, lowStockThreshold: 1, active: true }]),
  }), actor);
  if (!r.ok) throw new Error(r.error);
  productId = r.id;
  await setProductStatus(productId, "published", actor);
  variant = (await getAdminProduct(productId))!.variants[0].id;
});

afterAll(async () => {
  const orders = db.select({ id: t.orders.id }).from(t.orders).where(inArray(t.orders.phoneNormalized, [...phones]));
  await db.delete(t.couponRedemptions).where(inArray(t.couponRedemptions.orderId, orders));
  await db.delete(t.orders).where(inArray(t.orders.phoneNormalized, [...phones]));
  if (couponIds.length) await db.delete(t.coupons).where(inArray(t.coupons.id, couponIds));
  if (productId) await db.delete(t.products).where(eq(t.products.id, productId));
  await db.delete(t.auditLogs).where(eq(t.auditLogs.actorId, actor));
  await service.auth.admin.deleteUser(actor);
});

describe("order workflow", () => {
  it("confirm → ship → collect COD → partial refund, with payments, events and audit", async () => {
    const o = await order();
    expect(await act(o.id, { type: "status", to: "shipped" })).toEqual({ ok: false, error: "Cannot go from Pending confirmation to Shipped." });
    expect(await act(o.id, { type: "collect" })).toMatchObject({ ok: false }); // not shipped yet
    for (const to of ["confirmed", "processing", "shipped"] as const) expect(await act(o.id, { type: "status", to })).toEqual({ ok: true });

    expect(await act(o.id, { type: "collect" })).toEqual({ ok: true });
    expect(await act(o.id, { type: "collect" })).toMatchObject({ ok: false }); // only once
    expect(await act(o.id, { type: "refund", amountMillimes: o.totalMillimes + 1, note: "" })).toMatchObject({ ok: false });
    expect(await act(o.id, { type: "refund", amountMillimes: 5000, note: "Goodwill" })).toEqual({ ok: true });
    expect(await act(o.id, { type: "note", text: "Called the customer" })).toEqual({ ok: true });

    const after = (await getOrderById(o.id))!;
    expect([after.fulfilmentStatus, after.paymentStatus]).toEqual(["shipped", "partially_refunded"]);
    expect((await listPayments(o.id)).map((p) => [p.kind, p.amountMillimes])).toEqual([["charge", o.totalMillimes], ["refund", 5000]]);
    const [row] = await db.select({ r: t.orders.refundedMillimes }).from(t.orders).where(eq(t.orders.id, o.id));
    expect(row.r).toBe(5000);
    const messages = (await listOrderEvents(after)).map((e) => e.message);
    expect(messages).toEqual(expect.arrayContaining(["Status set to Shipped", expect.stringMatching(/^COD collected: /), "Refunded 5.000 TND — Goodwill", "Called the customer", "Order placed"]));
    const audits = await db.select({ action: t.auditLogs.action }).from(t.auditLogs).where(and(eq(t.auditLogs.entityId, o.id), eq(t.auditLogs.actorId, actor)));
    expect(audits.map((a) => a.action).sort()).toEqual(["order.collect", "order.note", "order.refund", "order.status", "order.status", "order.status"]);
  });

  it("cancel puts stock back through the ledger and restores the coupon", async () => {
    const c = await createPromoCode(promo(`ORD${run}`), actor);
    if (!c.ok) throw new Error(c.error);
    couponIds.push(c.id);
    const before = await stock();
    const o = await order(2, `ORD${run}`);
    expect(await stock()).toBe(before - 2);
    expect((await getPromoStats(`ORD${run}`)).uses).toBe(1);

    expect(await act(o.id, { type: "status", to: "cancelled" })).toEqual({ ok: true });
    expect(await stock()).toBe(before);
    const moves = await db.select().from(t.inventoryMovements).where(and(eq(t.inventoryMovements.orderId, o.id), eq(t.inventoryMovements.reason, "order_cancel")));
    expect(moves.map((m) => m.delta)).toEqual([2]);
    const [red] = await db.select().from(t.couponRedemptions).where(eq(t.couponRedemptions.orderId, o.id));
    expect(red.status).toBe("restored");
    const [coupon] = await db.select({ n: t.coupons.usesCount }).from(t.coupons).where(eq(t.coupons.id, c.id));
    expect(coupon.n).toBe(0);
    expect((await getPromoStats(`ORD${run}`)).uses).toBe(0);
    expect(await act(o.id, { type: "status", to: "confirmed" })).toMatchObject({ ok: false }); // closed
  });
});

describe("dashboard reconciles with SQL", () => {
  it("every figure matches an SQL aggregate over the same rows", async () => {
    const r = await getDashboardReport();
    const [s] = await db.execute<Record<string, number>>(sql`select
      (select coalesce(sum(subtotal_millimes), 0) from orders where fulfilment_status <> 'cancelled')::int as gross,
      (select coalesce(sum(discount_millimes), 0) from orders where fulfilment_status <> 'cancelled')::int as discounts,
      (select coalesce(sum(amount_millimes), 0) from payments where kind = 'refund' and status = 'succeeded')::int as refunds,
      (select coalesce(sum(case kind when 'charge' then amount_millimes else -amount_millimes end), 0) from payments where status = 'succeeded')::int as net,
      (select coalesce(sum(p.amount_millimes), 0) from payments p join orders o on o.id = p.order_id
        where p.kind = 'charge' and p.status = 'succeeded' and o.payment_method = 'cod')::int as cod_collected,
      (select coalesce(sum(total_millimes), 0) from orders where payment_method = 'cod' and fulfilment_status not in ('cancelled', 'returned')
        and payment_status in ('unpaid', 'pending'))::int as cod_uncollected,
      (select count(*) from orders)::int as orders,
      (select count(*) from orders where fulfilment_status = 'pending_confirmation')::int as pending,
      (select count(*) from orders where fulfilment_status = 'cancelled')::int as cancelled`);
    expect({
      gross: r.grossMillimes, discounts: r.discountsMillimes, refunds: r.refundsMillimes, net: r.netMillimes, cod_collected: r.codCollectedMillimes,
      cod_uncollected: r.codUncollectedMillimes, orders: r.orders, pending: r.pending, cancelled: r.cancelled,
    }).toEqual(s);
  });

  it("an uncollected COD order adds to COD uncollected, not to net revenue, until it is collected", async () => {
    const before = await getDashboardReport();
    const o = await order();
    const placed = await getDashboardReport();
    expect(placed.netMillimes).toBe(before.netMillimes);
    expect(placed.codUncollectedMillimes).toBe(before.codUncollectedMillimes + o.totalMillimes);

    for (const to of ["confirmed", "processing", "shipped"] as const) await act(o.id, { type: "status", to });
    await act(o.id, { type: "collect" });
    const collected = await getDashboardReport();
    expect(collected.netMillimes).toBe(before.netMillimes + o.totalMillimes);
    expect(collected.codCollectedMillimes).toBe(before.codCollectedMillimes + o.totalMillimes);
    expect(collected.codUncollectedMillimes).toBe(before.codUncollectedMillimes);
  });
});

describe("promo codes", () => {
  it("refuses duplicates and renaming a used code; duplicates as an inactive copy", async () => {
    const c = await createPromoCode(promo(`DUP${run}`), actor);
    if (!c.ok) throw new Error(c.error);
    couponIds.push(c.id);
    expect(await createPromoCode(promo(`dup${run}`.toUpperCase()), actor)).toMatchObject({ ok: false, field: "code" });

    const copy = await duplicatePromoCode(c.id, actor);
    if (!copy.ok) throw new Error(copy.error);
    couponIds.push(copy.id);
    const [row] = await db.select().from(t.coupons).where(eq(t.coupons.id, copy.id));
    expect([row.code, row.active, row.usesCount]).toEqual([`DUP${run}-COPY`, false, 0]);

    await order(1, `DUP${run}`);
    expect(await updatePromoCode(c.id, promo(`REN${run}`), actor)).toMatchObject({ ok: false, field: "code" });
    expect(await updatePromoCode(c.id, promo(`DUP${run}`, { description: "Edited" }), actor)).toEqual({ ok: true, id: c.id });
  });
});
