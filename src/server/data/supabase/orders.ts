// Admin orders, payments, reports and promo codes against Supabase (B5). Callers run requireAdmin() first and pass its id as `actorId`.
// Every order change runs in one transaction with the order row locked, its order_events row and its audit log.
import "server-only";
import { and, asc, desc, eq, ilike, ne, or, sql } from "drizzle-orm";
import { db } from "@/server/db";
import * as t from "@/server/db/schema";
import { formatTND, type Millimes } from "@/lib/money";
import type { PromoInput } from "@/lib/validation/promo";
import { audit } from "@/server/services/audit";
import { canCollect, canTransition, refundableMillimes, STATUS_LABEL } from "@/server/services/orders";
import { buildReport, storeAnalytics, type PromoStats } from "@/server/services/reports";
import type { FulfilmentStatus, Order, OrderEvent, OrderFilter, Payment } from "../types";
import { isUuid, iso, readGovernorates, readOrder, readOrders, readProducts, toPromo, type Q, type Tx } from "./read";
import { moveStock } from "./stock";

// ---- Orders

export async function listOrders(f: OrderFilter = {}) {
  const like = f.q ? `%${f.q.replace(/[\\%_]/g, "\\$&")}%` : null;
  return readOrders(and(
    f.status ? eq(t.orders.fulfilmentStatus, f.status) : undefined,
    like ? or(ilike(t.orders.reference, like), ilike(t.orders.customerName, like), ilike(t.orders.phone, like), ilike(t.orders.phoneNormalized, like)) : undefined,
  ));
}
export const getOrderByReference = (reference: string) => readOrder(eq(t.orders.reference, reference));
export const getOrderById = async (id: string) => (isUuid(id) ? readOrder(eq(t.orders.id, id)) : null);

const succeeded = eq(t.payments.status, "succeeded");
const toPayment = (p: typeof t.payments.$inferSelect): Payment => ({
  id: p.id, orderId: p.orderId, kind: p.kind, amountMillimes: p.amountMillimes, at: iso(p.occurredAt),
  note: (p.raw as { note?: string } | null)?.note ?? (p.kind === "refund" ? "Refund" : "COD collected"),
});
async function readPayments(orderId: string | null, q: Q = db) {
  return (await q.select().from(t.payments).where(and(succeeded, orderId ? eq(t.payments.orderId, orderId) : undefined)).orderBy(asc(t.payments.occurredAt))).map(toPayment);
}
export const listPayments = async (orderId: string) => (isUuid(orderId) ? readPayments(orderId) : []);

const KIND: Record<(typeof t.orderEvents.$inferSelect)["type"], OrderEvent["kind"]> = { status_change: "status", payment: "payment", refund: "payment", note: "note", system: "status" };

/** Newest first. "Placed" comes from the order itself, so orders without a placement event (seed data) show it too. */
export async function listOrderEvents(order: Order): Promise<OrderEvent[]> {
  const rows = await db.select().from(t.orderEvents).where(eq(t.orderEvents.orderId, order.id)).orderBy(desc(t.orderEvents.createdAt));
  const placed: OrderEvent = { id: `placed-${order.id}`, orderId: order.id, kind: "placed", message: "Order placed", at: order.placedAt };
  return [...rows.filter((e) => !(e.type === "status_change" && e.fromStatus === null)).map((e) => ({
    id: e.id, orderId: e.orderId, kind: KIND[e.type], at: iso(e.createdAt),
    message: e.note ?? `Status set to ${STATUS_LABEL[e.toStatus as FulfilmentStatus] ?? e.toStatus}`,
  })), placed];
}

export type OrderAction =
  | { type: "status"; to: FulfilmentStatus }
  | { type: "collect" }
  | { type: "refund"; amountMillimes: Millimes; note: string }
  | { type: "note"; text: string };

type Result = { ok: true } | { ok: false; error: string };
class Abort extends Error {}

export async function applyOrderAction(id: string, action: OrderAction, actorId: string): Promise<Result> {
  if (!isUuid(id)) return { ok: false, error: "Order not found." };
  try {
    await db.transaction(async (tx) => {
      const [o] = await tx.select().from(t.orders).where(eq(t.orders.id, id)).for("update");
      if (!o) throw new Abort("Order not found.");
      const event = (type: (typeof t.orderEvents.$inferInsert)["type"], note: string, status?: { from: string; to: string }) =>
        tx.insert(t.orderEvents).values({ orderId: id, type, note, fromStatus: status?.from ?? null, toStatus: status?.to ?? null, actorId });
      const log = (what: string, after: Record<string, unknown>) => audit({ actorId, action: `order.${what}`, entityType: "order", entityId: id, after }, tx);

      switch (action.type) {
        case "status": {
          if (!canTransition(o.fulfilmentStatus, action.to)) throw new Abort(`Cannot go from ${STATUS_LABEL[o.fulfilmentStatus]} to ${STATUS_LABEL[action.to]}.`);
          if (action.to === "cancelled") await restoreOnCancel(tx, o, actorId);
          await tx.update(t.orders).set({ fulfilmentStatus: action.to, updatedAt: new Date().toISOString() }).where(eq(t.orders.id, id));
          await event("status_change", `Status set to ${STATUS_LABEL[action.to]}${action.to === "cancelled" ? " — stock restored" : ""}`, { from: o.fulfilmentStatus, to: action.to });
          return log("status", { from: o.fulfilmentStatus, to: action.to });
        }
        case "collect": {
          if (!canCollect({ paymentMethod: o.paymentMethod, paymentStatus: o.paymentStatus, fulfilmentStatus: o.fulfilmentStatus } as Order))
            throw new Abort("Only shipped or delivered unpaid COD orders can be marked collected.");
          await tx.insert(t.payments).values({ orderId: id, provider: "cod", kind: "charge", status: "succeeded", amountMillimes: o.totalMillimes, collectedBy: actorId });
          await tx.update(t.orders).set({ paymentStatus: "paid", updatedAt: new Date().toISOString() }).where(eq(t.orders.id, id));
          await event("payment", `COD collected: ${formatTND(o.totalMillimes)}`);
          return log("collect", { amountMillimes: o.totalMillimes });
        }
        case "refund": {
          const left = refundableMillimes(await readPayments(id, tx));
          if (!Number.isInteger(action.amountMillimes) || action.amountMillimes <= 0 || action.amountMillimes > left) throw new Abort(`You can refund up to ${formatTND(left)}.`);
          await tx.insert(t.payments).values({ orderId: id, provider: o.paymentMethod, kind: "refund", status: "succeeded", amountMillimes: action.amountMillimes,
            raw: { note: action.note || "Refund" }, collectedBy: actorId });
          await tx.update(t.orders).set({
            paymentStatus: action.amountMillimes === left ? "refunded" : "partially_refunded",
            refundedMillimes: sql`${t.orders.refundedMillimes} + ${action.amountMillimes}`, updatedAt: new Date().toISOString(),
          }).where(eq(t.orders.id, id));
          if (action.amountMillimes === left) await restoreCoupon(tx, id, "restoreOnRefund");
          await event("refund", `Refunded ${formatTND(action.amountMillimes)}${action.note ? ` — ${action.note}` : ""}`);
          return log("refund", { amountMillimes: action.amountMillimes, note: action.note });
        }
        case "note": {
          const text = action.text.trim();
          if (!text) throw new Abort("Write a note first.");
          await event("note", text);
          return log("note", { text });
        }
      }
    });
  } catch (e) {
    if (e instanceof Abort) return { ok: false, error: e.message };
    throw e;
  }
  return { ok: true };
}

/** PLAN.md §12: cancel puts every unit back through the ledger and, if the coupon says so, gives the redemption back. A paid order still needs a refund. */
async function restoreOnCancel(tx: Tx, o: typeof t.orders.$inferSelect, actorId: string) {
  const items = await tx.select().from(t.orderItems).where(eq(t.orderItems.orderId, o.id));
  // Variant-id order, like placeOrder, so a cancel and an order cannot deadlock.
  for (const it of items.filter((x) => x.variantId).sort((a, b) => a.variantId!.localeCompare(b.variantId!))) {
    await moveStock(tx, { variantId: it.variantId!, delta: it.quantity, reason: "order_cancel", note: o.reference, orderId: o.id, actorId });
  }
  await restoreCoupon(tx, o.id, "restoreOnCancel");
}

async function restoreCoupon(tx: Tx, orderId: string, rule: "restoreOnCancel" | "restoreOnRefund") {
  const [r] = await tx.select({ id: t.couponRedemptions.id, couponId: t.couponRedemptions.couponId }).from(t.couponRedemptions)
    .innerJoin(t.coupons, eq(t.coupons.id, t.couponRedemptions.couponId))
    .where(and(eq(t.couponRedemptions.orderId, orderId), eq(t.couponRedemptions.status, "active"), eq(t.coupons[rule], true)));
  if (!r) return;
  await tx.update(t.couponRedemptions).set({ status: "restored" }).where(eq(t.couponRedemptions.id, r.id));
  await tx.update(t.coupons).set({ usesCount: sql`greatest(${t.coupons.usesCount} - 1, 0)` }).where(eq(t.coupons.id, r.couponId));
}

// ---- Reports (PLAN.md §12 definitions live in services/reports.ts; tests/integration/orders.test.ts reconciles them with SQL)

export async function getDashboardReport(now = new Date()) {
  const [orders, payments, products, promoCodes] = await Promise.all([readOrders(undefined), readPayments(null), readProducts(), listPromoCodes()]);
  return buildReport({ orders, payments, products, promoCodes }, now);
}

export async function getStoreAnalytics() {
  const [orders, products, govs] = await Promise.all([readOrders(undefined), readProducts(), readGovernorates()]);
  return storeAnalytics(orders, products, (id) => govs.find((g) => g.id === id)?.name ?? id);
}

// ---- Promo codes

export const listPromoCodes = async () => (await db.select().from(t.coupons).orderBy(desc(t.coupons.createdAt), asc(t.coupons.code))).map(toPromo);
export const getPromoCodeById = async (id: string) => {
  if (!isUuid(id)) return null;
  const [c] = await db.select().from(t.coupons).where(eq(t.coupons.id, id));
  return c ? toPromo(c) : null;
};

/** Redemptions of a code = its non-cancelled orders (same definition as services/reports.ts promoStats). */
export async function getPromoStats(code: string): Promise<PromoStats> {
  const [r] = await db.select({
    uses: sql<number>`count(*)::int`, discount: sql<number>`coalesce(sum(${t.orders.discountMillimes}), 0)::int`, revenue: sql<number>`coalesce(sum(${t.orders.totalMillimes}), 0)::int`,
  }).from(t.orders).where(and(eq(t.orders.couponCode, code), ne(t.orders.fulfilmentStatus, "cancelled")));
  return { code, uses: r.uses, discountMillimes: r.discount, revenueMillimes: r.revenue };
}
export const listOrdersWithCode = (code: string) => readOrders(eq(t.orders.couponCode, code));

type Saved = { ok: true; id: string } | { ok: false; error: string; field?: "code" };
const taken = async (q: Q, code: string, exceptId?: string) =>
  (await q.select({ id: t.coupons.id }).from(t.coupons).where(and(eq(t.coupons.code, code), exceptId ? ne(t.coupons.id, exceptId) : undefined))).length > 0;
const row = (i: PromoInput) => ({
  code: i.code, description: i.description, type: i.type, value: i.value, startsAt: i.startsAt, endsAt: i.endsAt, minSubtotalMillimes: i.minSubtotalMillimes,
  maxDiscountMillimes: i.maxDiscountMillimes, usageLimit: i.usageLimit, perCustomerLimit: i.perCustomerLimit, eligibility: i.eligibility, active: i.active,
});

export async function createPromoCode(input: PromoInput, actorId: string): Promise<Saved> {
  return db.transaction(async (tx) => {
    if (await taken(tx, input.code)) return { ok: false, error: "This code already exists.", field: "code" } as const;
    const [c] = await tx.insert(t.coupons).values(row(input)).returning({ id: t.coupons.id });
    await audit({ actorId, action: "coupon.create", entityType: "coupon", entityId: c.id, after: row(input) }, tx);
    return { ok: true, id: c.id } as const;
  });
}

export async function updatePromoCode(id: string, input: PromoInput, actorId: string): Promise<Saved> {
  if (!isUuid(id)) return { ok: false, error: "Promo code not found." };
  return db.transaction(async (tx) => {
    const [c] = await tx.select().from(t.coupons).where(eq(t.coupons.id, id)).for("update");
    if (!c) return { ok: false, error: "Promo code not found." } as const;
    if (await taken(tx, input.code, id)) return { ok: false, error: "This code already exists.", field: "code" } as const;
    // Renaming a used code would orphan its order history (orders keep the code as text).
    if (input.code.toUpperCase() !== c.code.toUpperCase() && c.usesCount > 0)
      return { ok: false, error: "A code that has been used cannot be renamed. Duplicate it instead.", field: "code" } as const;
    await tx.update(t.coupons).set({ ...row(input), updatedAt: new Date().toISOString() }).where(eq(t.coupons.id, id));
    await audit({ actorId, action: "coupon.update", entityType: "coupon", entityId: id, before: toPromo(c), after: row(input) }, tx);
    return { ok: true, id } as const;
  });
}

/** Copy as an inactive "<CODE>-COPY" (then -COPY2, …) with zero uses. */
export async function duplicatePromoCode(id: string, actorId: string): Promise<Saved> {
  const c = await getPromoCodeById(id);
  if (!c) return { ok: false, error: "Promo code not found." };
  const base = c.code.slice(0, 24);
  let code = `${base}-COPY`;
  for (let n = 2; await taken(db, code); n++) code = `${base}-COPY${n}`;
  return createPromoCode({ ...c, code, active: false }, actorId); // row() keeps only PromoInput fields: id and usesCount are dropped
}

export async function setPromoActive(id: string, active: boolean, actorId: string) {
  if (!isUuid(id)) return;
  await db.transaction(async (tx) => {
    await tx.update(t.coupons).set({ active, updatedAt: new Date().toISOString() }).where(eq(t.coupons.id, id));
    await audit({ actorId, action: active ? "coupon.activate" : "coupon.deactivate", entityType: "coupon", entityId: id }, tx);
  });
}
