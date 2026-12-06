// Phase 1 admin side of the data layer (F8). In-memory like the rest of mock/: changes reset on server restart.
import { randomUUID } from "node:crypto";
import * as db from "./seed";
import { moveStock } from "./inventory";
import type { FulfilmentStatus, Order, OrderEvent, Payment, PromoCode } from "../types";
import type { PromoInput } from "@/lib/validation/promo";
import { canCollect, canTransition, refundableMillimes, STATUS_LABEL } from "@/server/services/orders";
import { buildReport, promoStats } from "@/server/services/reports";
import { formatTND, type Millimes } from "@/lib/money";

const later = (iso: string, hours: number) => new Date(Date.parse(iso) + hours * 3_600_000).toISOString();

// Seed history: paid/refunded orders get their charge (and refund); handled orders get one status event.
const payments: Payment[] = db.orders.flatMap((o) => [
  ...(o.paymentStatus === "paid" || o.paymentStatus === "refunded"
    ? [{ id: `pay-${o.id}`, orderId: o.id, kind: "charge" as const, amountMillimes: o.totalMillimes, note: o.paymentMethod === "cod" ? "COD collected" : "Konnect payment", at: later(o.placedAt, 48) }]
    : []),
  ...(o.paymentStatus === "refunded"
    ? [{ id: `ref-${o.id}`, orderId: o.id, kind: "refund" as const, amountMillimes: o.totalMillimes, note: "Full refund", at: later(o.placedAt, 96) }]
    : []),
]);
const events: OrderEvent[] = db.orders
  .filter((o) => o.fulfilmentStatus !== "pending_confirmation")
  .map((o) => ({ id: `ev-${o.id}`, orderId: o.id, kind: "status", message: `Status set to ${STATUS_LABEL[o.fulfilmentStatus]}`, at: later(o.placedAt, 24) }));

const log = (orderId: string, kind: OrderEvent["kind"], message: string) =>
  events.push({ id: randomUUID(), orderId, kind, message, at: new Date().toISOString() });

export const getOrderById = async (id: string) => db.orders.find((o) => o.id === id) ?? null;
export const listPayments = async (orderId: string) => payments.filter((p) => p.orderId === orderId);

/** Newest first; "placed" comes from the order itself so storefront orders need no extra write. */
export async function listOrderEvents(order: Order): Promise<OrderEvent[]> {
  const placed: OrderEvent = { id: `placed-${order.id}`, orderId: order.id, kind: "placed", message: "Order placed", at: order.placedAt };
  return [placed, ...events.filter((e) => e.orderId === order.id)].sort((a, b) => b.at.localeCompare(a.at));
}

export type OrderAction =
  | { type: "status"; to: FulfilmentStatus }
  | { type: "collect" }
  | { type: "refund"; amountMillimes: Millimes; note: string }
  | { type: "note"; text: string };

export async function applyOrderAction(id: string, action: OrderAction): Promise<{ ok: true } | { ok: false; error: string }> {
  const o = db.orders.find((x) => x.id === id);
  if (!o) return { ok: false, error: "Order not found." };
  const mine = payments.filter((p) => p.orderId === id);

  switch (action.type) {
    case "status": {
      if (!canTransition(o.fulfilmentStatus, action.to)) return { ok: false, error: `Cannot go from ${STATUS_LABEL[o.fulfilmentStatus]} to ${STATUS_LABEL[action.to]}.` };
      if (action.to === "cancelled") {
        // Restore stock and the coupon use (PLAN.md §12); a paid order still needs a separate refund.
        for (const it of o.items) moveStock(it.variantId, it.quantity, "order_cancel", o.reference, o.id);
        const coupon = o.couponCode ? db.promoCodes.find((c) => c.code === o.couponCode) : null;
        if (coupon && coupon.usesCount > 0) coupon.usesCount--;
      }
      o.fulfilmentStatus = action.to;
      log(id, "status", `Status set to ${STATUS_LABEL[action.to]}${action.to === "cancelled" ? " — stock restored" : ""}`);
      return { ok: true };
    }
    case "collect": {
      if (!canCollect(o)) return { ok: false, error: "Only shipped or delivered unpaid COD orders can be marked collected." };
      payments.push({ id: randomUUID(), orderId: id, kind: "charge", amountMillimes: o.totalMillimes, note: "COD collected", at: new Date().toISOString() });
      o.paymentStatus = "paid";
      log(id, "payment", `COD collected: ${formatTND(o.totalMillimes)}`);
      return { ok: true };
    }
    case "refund": {
      const left = refundableMillimes(mine);
      if (action.amountMillimes <= 0 || action.amountMillimes > left) return { ok: false, error: `You can refund up to ${formatTND(left)}.` };
      payments.push({ id: randomUUID(), orderId: id, kind: "refund", amountMillimes: action.amountMillimes, note: action.note || "Refund", at: new Date().toISOString() });
      o.paymentStatus = action.amountMillimes === left ? "refunded" : "partially_refunded";
      log(id, "payment", `Refunded ${formatTND(action.amountMillimes)}${action.note ? ` — ${action.note}` : ""}`);
      return { ok: true };
    }
    case "note": {
      if (!action.text.trim()) return { ok: false, error: "Write a note first." };
      log(id, "note", action.text.trim());
      return { ok: true };
    }
  }
}

export async function getDashboardReport(now = new Date()) {
  return buildReport({ orders: db.orders, payments, products: db.products, promoCodes: db.promoCodes }, now);
}

// ---- Promo codes

export const getPromoCodeById = async (id: string) => db.promoCodes.find((c) => c.id === id) ?? null;
export const getPromoStats = async (code: string) => promoStats(code, db.orders);
export const listOrdersWithCode = async (code: string) =>
  db.orders.filter((o) => o.couponCode === code).sort((a, b) => b.placedAt.localeCompare(a.placedAt));

type Saved = { ok: true; id: string } | { ok: false; error: string; field?: "code" };
const taken = (code: string, exceptId?: string) => db.promoCodes.some((c) => c.code === code && c.id !== exceptId);

export async function createPromoCode(input: PromoInput): Promise<Saved> {
  if (taken(input.code)) return { ok: false, error: "This code already exists.", field: "code" };
  const id = `pc-${randomUUID()}`;
  db.promoCodes.push({ ...input, id, usesCount: 0 });
  return { ok: true, id };
}

export async function updatePromoCode(id: string, input: PromoInput): Promise<Saved> {
  const c = db.promoCodes.find((x) => x.id === id);
  if (!c) return { ok: false, error: "Promo code not found." };
  if (taken(input.code, id)) return { ok: false, error: "This code already exists.", field: "code" };
  // Renaming a used code would orphan its order history.
  if (input.code !== c.code && c.usesCount > 0) return { ok: false, error: "A code that has been used cannot be renamed. Duplicate it instead.", field: "code" };
  Object.assign(c, input);
  return { ok: true, id };
}

/** Copy as an inactive "<CODE>-COPY" (then -COPY2, …) with zero uses. */
export async function duplicatePromoCode(id: string): Promise<Saved> {
  const c = db.promoCodes.find((x) => x.id === id);
  if (!c) return { ok: false, error: "Promo code not found." };
  const base = c.code.slice(0, 24);
  let code = `${base}-COPY`;
  for (let n = 2; taken(code); n++) code = `${base}-COPY${n}`;
  const copy: PromoCode = { ...c, id: `pc-${randomUUID()}`, code, active: false, usesCount: 0 };
  db.promoCodes.push(copy);
  return { ok: true, id: copy.id };
}

export async function setPromoActive(id: string, active: boolean) {
  const c = db.promoCodes.find((x) => x.id === id);
  if (c) c.active = active;
}
