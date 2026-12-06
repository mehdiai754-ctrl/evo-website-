import { describe, expect, it } from "vitest";
import { evaluateCoupon, shippingFor, type PromoResult } from "@/server/services/promo";
import type { PromoCode } from "@/server/data/types";

const now = new Date("2026-12-06T12:00:00Z");
const coupon = (over: Partial<PromoCode> = {}): PromoCode => ({
  id: "c", code: "TEST", description: "", type: "percent", value: 1000, startsAt: "2026-01-01T00:00:00Z", endsAt: null,
  minSubtotalMillimes: 0, maxDiscountMillimes: null, usageLimit: null, perCustomerLimit: null, eligibility: "all", active: true, usesCount: 0,
  ...over,
});
const lines = (...totals: number[]) => totals.map((t, i) => ({ variantId: `v${i}`, lineTotalMillimes: t }));
const reason = (r: PromoResult) => (r.ok ? null : r.reason);

describe("evaluateCoupon — checks, in order", () => {
  it("rejects unknown, inactive, not-yet-started, expired and exhausted codes", () => {
    expect(reason(evaluateCoupon(null, lines(1000), { now }))).toMatch(/does not exist/);
    expect(reason(evaluateCoupon(coupon({ active: false }), lines(1000), { now }))).toMatch(/no longer active/);
    expect(reason(evaluateCoupon(coupon({ startsAt: "2027-01-01T00:00:00Z" }), lines(1000), { now }))).toMatch(/expired/);
    expect(reason(evaluateCoupon(coupon({ endsAt: "2026-12-06T12:00:00Z" }), lines(1000), { now }))).toMatch(/expired/);
    expect(reason(evaluateCoupon(coupon({ usageLimit: 5, usesCount: 5 }), lines(1000), { now }))).toMatch(/usage limit/);
  });

  it("enforces the per-customer limit and first-order rule only when the customer is known", () => {
    const c = coupon({ perCustomerLimit: 1, eligibility: "first_order" });
    expect(evaluateCoupon(c, lines(1000), { now }).ok).toBe(true); // preview: unknown customer
    expect(reason(evaluateCoupon(c, lines(1000), { now, customerUses: 1 }))).toMatch(/already used/);
    expect(reason(evaluateCoupon(c, lines(1000), { now, customerUses: 0, hasPriorOrder: true }))).toMatch(/first orders/);
    expect(evaluateCoupon(c, lines(1000), { now, customerUses: 0, hasPriorOrder: false }).ok).toBe(true);
  });

  it("requires the minimum subtotal and a non-empty bag", () => {
    expect(reason(evaluateCoupon(coupon({ minSubtotalMillimes: 200_000 }), lines(199_999), { now }))).toMatch(/minimum/);
    expect(evaluateCoupon(coupon({ minSubtotalMillimes: 200_000 }), lines(150_000, 50_000), { now }).ok).toBe(true);
    expect(reason(evaluateCoupon(coupon(), [], { now }))).toMatch(/empty/);
  });
});

describe("evaluateCoupon — maths", () => {
  it("percent floors and respects the max discount", () => {
    expect(evaluateCoupon(coupon({ value: 1000 }), lines(89_999), { now })).toMatchObject({ discountMillimes: 8_999 });
    expect(evaluateCoupon(coupon({ value: 5000, maxDiscountMillimes: 50_000 }), lines(400_000), { now })).toMatchObject({ discountMillimes: 50_000 });
  });

  it("fixed is capped at the subtotal (never negative)", () => {
    expect(evaluateCoupon(coupon({ type: "fixed", value: 20_000 }), lines(15_000), { now })).toMatchObject({ discountMillimes: 15_000 });
  });

  it("free shipping gives no discount but flags shipping", () => {
    expect(evaluateCoupon(coupon({ type: "free_shipping", value: 0 }), lines(1000), { now })).toMatchObject({ discountMillimes: 0, freeShipping: true });
  });

  it("allocates line discounts that always add up exactly and never exceed a line", () => {
    for (let seed = 1; seed < 500; seed++) {
      const ts = Array.from({ length: (seed % 4) + 1 }, (_, i) => ((seed * 7919 + i * 104_729) % 300_000) + 1);
      const r = evaluateCoupon(coupon({ type: "fixed", value: (seed * 3331) % 400_000 }), lines(...ts), { now });
      if (!r.ok) throw new Error(r.reason);
      expect(r.lineDiscounts.reduce((a, b) => a + b, 0)).toBe(r.discountMillimes);
      r.lineDiscounts.forEach((d, i) => expect(d).toBeLessThanOrEqual(ts[i]));
    }
  });
});

describe("shippingFor", () => {
  const zone = { rateMillimes: 7_000, freeThresholdMillimes: 250_000 };
  it("charges the zone rate below the threshold, nothing at or above it or with free shipping", () => {
    expect(shippingFor(zone, 249_999, false)).toBe(7_000);
    expect(shippingFor(zone, 250_000, false)).toBe(0);
    expect(shippingFor(zone, 10_000, true)).toBe(0);
    expect(shippingFor({ ...zone, freeThresholdMillimes: null }, 10_000_000, false)).toBe(7_000);
  });
});
