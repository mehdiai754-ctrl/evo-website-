// Pure promo engine (PLAN.md §14). No I/O: the caller supplies the coupon, the priced lines and the customer context.
import { applyBps, sum, type Millimes } from "@/lib/money";
import type { PromoCode } from "@/server/data/types";

export interface PromoLine { variantId: string; lineTotalMillimes: Millimes }

export interface PromoContext {
  now: Date;
  /** Active redemptions by this phone. Undefined = unknown (cart preview): the check runs again at placement. */
  customerUses?: number;
  /** A non-cancelled order already exists for this phone. Undefined = unknown. */
  hasPriorOrder?: boolean;
}

export type PromoResult =
  | { ok: true; discountMillimes: Millimes; lineDiscounts: Millimes[]; freeShipping: boolean }
  | { ok: false; reason: string };

const fail = (reason: string): PromoResult => ({ ok: false, reason });

export function evaluateCoupon(coupon: PromoCode | null, lines: PromoLine[], ctx: PromoContext): PromoResult {
  if (!coupon) return fail("This code does not exist.");
  if (!coupon.active) return fail("This code is no longer active.");
  const now = ctx.now.getTime();
  if (now < Date.parse(coupon.startsAt) || (coupon.endsAt !== null && now >= Date.parse(coupon.endsAt))) return fail("This code has expired.");
  if (coupon.usageLimit !== null && coupon.usesCount >= coupon.usageLimit) return fail("This code has reached its usage limit.");
  if (coupon.perCustomerLimit !== null && ctx.customerUses !== undefined && ctx.customerUses >= coupon.perCustomerLimit)
    return fail("You have already used this code.");
  if (coupon.eligibility === "first_order" && ctx.hasPriorOrder) return fail("This code is for first orders only.");

  // shortcut: PromoCode has no include/exclude lists yet, so every line is eligible; add them with the admin promo editor (F8/B5).
  const eligible = lines.map((l) => l.lineTotalMillimes);
  const eligibleSubtotal = sum(eligible);
  if (eligibleSubtotal === 0) return fail("Your bag is empty.");
  if (eligibleSubtotal < coupon.minSubtotalMillimes) return fail("Your bag is below this code's minimum.");

  if (coupon.type === "free_shipping") return { ok: true, discountMillimes: 0, lineDiscounts: eligible.map(() => 0), freeShipping: true };

  let discount = coupon.type === "percent" ? applyBps(eligibleSubtotal, coupon.value) : coupon.value;
  if (coupon.maxDiscountMillimes !== null) discount = Math.min(discount, coupon.maxDiscountMillimes);
  discount = Math.min(discount, eligibleSubtotal); // never negative totals

  // Pro-rata per line (floored), remainder on the last line, so per-line refunds add up exactly.
  const lineDiscounts = eligible.map((t) => Math.floor((discount * t) / eligibleSubtotal));
  lineDiscounts[lineDiscounts.length - 1] += discount - sum(lineDiscounts);
  return { ok: true, discountMillimes: discount, lineDiscounts, freeShipping: false };
}

/** Shipping for a zone; the free threshold applies to the subtotal after discount (PLAN.md §16). */
export function shippingFor(
  zone: { rateMillimes: Millimes; freeThresholdMillimes: Millimes | null },
  subtotalAfterDiscount: Millimes,
  freeShipping: boolean,
): Millimes {
  if (freeShipping) return 0;
  return zone.freeThresholdMillimes !== null && subtotalAfterDiscount >= zone.freeThresholdMillimes ? 0 : zone.rateMillimes;
}
