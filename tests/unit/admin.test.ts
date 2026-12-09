import { describe, expect, it } from "vitest";
import { toCsv } from "@/lib/csv";
import { tnd } from "@/lib/money";
import { promoFormSchema, tunisLocal } from "@/lib/validation/promo";
import {
  applyOrderAction, createPromoCode, duplicatePromoCode, getDashboardReport, getOrderById, listOrderEvents, listPayments, updatePromoCode,
} from "@/server/data/mock";
import { orders, products, promoCodes } from "@/server/data/mock/seed";
import { canTransition, refundableMillimes } from "@/server/services/orders";
import { buildReport } from "@/server/services/reports";
import type { Order, Payment } from "@/server/data/types";

const order = (over: Partial<Order>): Order => ({
  id: "x", reference: "EVO-TEST0001", fulfilmentStatus: "delivered", paymentStatus: "paid", paymentMethod: "cod", customerName: "A", phone: "+21622000000",
  email: null, governorateId: "tunis", city: "Tunis", addressLine: "1 Rue", items: [], subtotalMillimes: tnd(100), discountMillimes: tnd(10),
  shippingMillimes: tnd(7), totalMillimes: tnd(97), couponCode: null, placedAt: "2026-12-05T10:00:00.000Z", ...over,
});
const pay = (orderId: string, kind: Payment["kind"], amount: number): Payment => ({ id: `${orderId}${kind}`, orderId, kind, amountMillimes: tnd(amount), note: "", at: "" });

describe("order workflow", () => {
  it("allows only the mapped transitions", () => {
    expect(canTransition("pending_confirmation", "confirmed")).toBe(true);
    expect(canTransition("pending_confirmation", "shipped")).toBe(false);
    expect(canTransition("delivered", "cancelled")).toBe(false);
    expect(canTransition("cancelled", "confirmed")).toBe(false);
  });

  it("refundable = charges − refunds", () => {
    expect(refundableMillimes([pay("a", "charge", 100), pay("a", "refund", 30)])).toBe(tnd(70));
  });

  it("cancel restores stock and the coupon use, and logs an event", async () => {
    const o = orders.find((x) => x.fulfilmentStatus === "pending_confirmation")!;
    const it0 = o.items[0];
    const v = products.find((p) => p.id === it0.productId)!.variants.find((x) => x.id === it0.variantId)!;
    const before = v.stockOnHand + o.items.filter((i) => i.variantId === v.id).reduce((a, i) => a + i.quantity, 0);
    expect(await applyOrderAction(o.id, { type: "status", to: "cancelled" })).toEqual({ ok: true });
    expect(v.stockOnHand).toBe(before);
    expect((await listOrderEvents(o))[0].message).toMatch(/Cancelled — stock restored/);
    expect(await applyOrderAction(o.id, { type: "status", to: "confirmed" })).toMatchObject({ ok: false });
  });

  it("COD collect then partial and full refunds, never above what was charged", async () => {
    const o = orders.find((x) => x.paymentMethod === "cod" && x.paymentStatus === "unpaid" && x.fulfilmentStatus === "pending_confirmation")!;
    expect(await applyOrderAction(o.id, { type: "collect" })).toMatchObject({ ok: false }); // not shipped yet
    for (const to of ["confirmed", "processing", "shipped"] as const) await applyOrderAction(o.id, { type: "status", to });
    expect(await applyOrderAction(o.id, { type: "collect" })).toEqual({ ok: true });
    expect(o.paymentStatus).toBe("paid");
    expect(await applyOrderAction(o.id, { type: "collect" })).toMatchObject({ ok: false }); // only once
    expect(await applyOrderAction(o.id, { type: "refund", amountMillimes: o.totalMillimes + 1, note: "" })).toMatchObject({ ok: false });
    await applyOrderAction(o.id, { type: "refund", amountMillimes: 1000, note: "Damaged" });
    expect(o.paymentStatus).toBe("partially_refunded");
    await applyOrderAction(o.id, { type: "refund", amountMillimes: o.totalMillimes - 1000, note: "" });
    expect(o.paymentStatus).toBe("refunded");
    expect(refundableMillimes(await listPayments(o.id))).toBe(0);
    expect((await getOrderById(o.id))!.paymentStatus).toBe("refunded");
  });
});

describe("reports", () => {
  const now = new Date("2026-12-06T12:00:00.000Z");
  const rows = [
    order({ id: "a" }), // delivered COD, collected
    order({ id: "b", paymentStatus: "unpaid", fulfilmentStatus: "shipped", placedAt: "2026-12-06T09:00:00.000Z" }), // COD uncollected
    order({ id: "c", fulfilmentStatus: "cancelled", paymentStatus: "unpaid" }),
    order({ id: "d", paymentStatus: "partially_refunded", couponCode: "WELCOME10" }),
  ];
  const r = buildReport({ orders: rows, payments: [pay("a", "charge", 97), pay("d", "charge", 97), pay("d", "refund", 20)], products: [], promoCodes: promoCodes.slice(0, 1) }, now, 3);

  it("follows the PLAN.md §12 definitions", () => {
    expect(r.grossMillimes).toBe(tnd(300)); // cancelled excluded
    expect(r.discountsMillimes).toBe(tnd(30));
    expect(r.refundsMillimes).toBe(tnd(20));
    expect(r.netMillimes).toBe(tnd(174));
    expect(r.codCollectedMillimes).toBe(tnd(194)); // a and d
    expect(r.codUncollectedMillimes).toBe(tnd(97));
    expect([r.orders, r.pending, r.completed, r.cancelled]).toEqual([4, 0, 2, 1]);
    expect(r.aovMillimes).toBe(tnd(97));
    expect(r.promos[0]).toMatchObject({ code: "WELCOME10", uses: 1, discountMillimes: tnd(10) });
  });

  it("buckets the trend by UTC day", () => {
    expect(r.trend.map((d) => d.date)).toEqual(["2026-12-04", "2026-12-05", "2026-12-06"]);
    expect(r.trend.map((d) => d.orders)).toEqual([0, 2, 1]);
  });

  it("runs on the seed", async () => {
    const seed = await getDashboardReport(now);
    expect(seed.grossMillimes).toBeGreaterThan(0);
    expect(seed.recentOrders).toHaveLength(6);
  });
});

describe("promo admin", () => {
  const form = (over: Record<string, unknown> = {}) => ({
    code: "launch15", description: "Launch", type: "percent", value: "15", startsAt: "2026-12-01", endsAt: "", minSubtotal: "50",
    maxDiscount: "30", usageLimit: "", perCustomerLimit: "1", eligibility: "all", active: "on", ...over,
  });

  it("converts units and validates", () => {
    expect(promoFormSchema.parse(form())).toMatchObject({
      code: "LAUNCH15", value: 1500, minSubtotalMillimes: tnd(50), maxDiscountMillimes: tnd(30), usageLimit: null, perCustomerLimit: 1,
      endsAt: null, startsAt: "2026-11-30T23:00:00.000Z", active: true, // a bare date is midnight in Tunis
    });
    // Exact Tunis times round-trip through the form; a window of a few hours is allowed.
    const timed = promoFormSchema.parse(form({ startsAt: "2026-12-24T18:00", endsAt: "2026-12-24T21:30" }));
    expect(timed).toMatchObject({ startsAt: "2026-12-24T17:00:00.000Z", endsAt: "2026-12-24T20:30:00.000Z" });
    expect(tunisLocal(timed.endsAt!)).toBe("2026-12-24T21:30");
    expect(promoFormSchema.safeParse(form({ startsAt: "2026-12-24T18:00", endsAt: "2026-12-24T18:00" })).success).toBe(false);
    expect(promoFormSchema.parse(form({ type: "fixed", value: "20", active: undefined }))).toMatchObject({ value: tnd(20), maxDiscountMillimes: null, active: false });
    expect(promoFormSchema.safeParse(form({ value: "120" })).success).toBe(false);
    expect(promoFormSchema.safeParse(form({ endsAt: "2026-11-01" })).success).toBe(false);
    expect(promoFormSchema.safeParse(form({ code: "a b" })).success).toBe(false);
  });

  it("creates, refuses duplicates, duplicates as inactive copies", async () => {
    const input = promoFormSchema.parse(form({ code: "ADMINTEST" }));
    const r = await createPromoCode(input);
    expect(r.ok).toBe(true);
    expect(await createPromoCode(input)).toMatchObject({ ok: false, field: "code" });
    const d1 = await duplicatePromoCode(r.ok ? r.id : "");
    const d2 = await duplicatePromoCode(r.ok ? r.id : "");
    const codes = promoCodes.filter((c) => [d1, d2].some((d) => d.ok && d.id === c.id));
    expect(codes.map((c) => [c.code, c.active, c.usesCount])).toEqual([["ADMINTEST-COPY", false, 0], ["ADMINTEST-COPY2", false, 0]]);
  });

  it("will not rename a used code", async () => {
    const used = promoCodes.find((c) => c.usesCount > 0)!;
    const input = promoFormSchema.parse(form({ code: "RENAMED1" }));
    expect(await updatePromoCode(used.id, input)).toMatchObject({ ok: false, field: "code" });
  });
});

describe("csv", () => {
  it("quotes and neutralises formulas", () => {
    expect(toCsv([["a,b", 'say "hi"', null, 3], ["=SUM(A1)", "-5", "ok"]])).toBe('"a,b","say ""hi""",,3\r\n\'=SUM(A1),\'-5,ok\r\n');
  });
});
