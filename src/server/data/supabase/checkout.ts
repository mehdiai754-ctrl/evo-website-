// Cart pricing and COD order placement against Supabase.
// B4: one transaction per order. Stock updates are conditional and taken in variant-id order (no oversell, no deadlock);
// the coupon row is locked and re-evaluated inside the transaction (no double use, per-customer limits hold under concurrency).
import "server-only";
import { createHash, createHmac, randomInt, timingSafeEqual } from "node:crypto";
import { and, eq, inArray, isNull, ne, sql } from "drizzle-orm";
import { db } from "@/server/db";
import * as t from "@/server/db/schema";
import { includedTax, sum } from "@/lib/money";
import { mediaPath } from "@/lib/media";
import type { CheckoutInput } from "@/lib/validation/checkout";
import { evaluateCoupon, shippingFor } from "@/server/services/promo";
import type { Quote, QuoteLine, TrackedOrder } from "../types";
import { effectivePrice } from "../filter";
import { isUuid, readGovernorates, readOrder, readProducts, readShippingZones, toPromo, uuids, type Tx } from "./read";
import { moveStock } from "./stock";

export async function getPromoCodeByCode(code: string) {
  const [c] = await db.select().from(t.coupons).where(eq(t.coupons.code, code.trim().toUpperCase())).limit(1); // code is citext
  return c ? toPromo(c) : null;
}

/** Re-prices the cart from the database (never trusts client prices), caps quantities at stock, applies promo and shipping. */
export async function quoteCart(input: { lines: { variantId: string; quantity: number }[]; governorateId?: string; promoCode?: string }): Promise<Quote> {
  const rows = await db.select({ productId: t.productVariants.productId }).from(t.productVariants)
    .where(inArray(t.productVariants.id, uuids(input.lines.map((l) => l.variantId))));
  const products = await readProducts({ published: true, ids: [...new Set(rows.map((r) => r.productId))] });
  const notices: string[] = [];
  const lines: QuoteLine[] = [];
  for (const { variantId, quantity } of input.lines) {
    const product = products.find((p) => p.variants.some((v) => v.id === variantId));
    const v = product?.variants.find((x) => x.id === variantId);
    if (!product || !v || !v.active || v.stockOnHand <= 0) {
      notices.push(`${product?.name ?? "An item"}${v ? ` (${v.colorName}, ${v.size})` : ""} is no longer available and was removed.`);
      continue;
    }
    if (quantity > v.stockOnHand) notices.push(`Only ${v.stockOnHand} left of ${product.name} (${v.colorName}, ${v.size}): quantity reduced.`);
    lines.push({
      variantId, productId: product.id, slug: product.slug, name: product.name, colorName: v.colorName, size: v.size,
      image: product.images.find((i) => i.colorName === v.colorName)?.src ?? product.images[0].src,
      unitPriceMillimes: effectivePrice(product), quantity: Math.min(quantity, v.stockOnHand), maxQuantity: v.stockOnHand,
    });
  }
  const priced = lines.map((l) => ({ variantId: l.variantId, lineTotalMillimes: l.unitPriceMillimes * l.quantity }));
  const subtotal = sum(priced.map((l) => l.lineTotalMillimes));

  let discount = 0, freeShipping = false, promo: Quote["promo"] = null;
  if (input.promoCode) {
    const coupon = await getPromoCodeByCode(input.promoCode);
    // No customer context here: per-customer and first-order checks run at placement, so a preview cannot reveal a phone's history.
    const r = evaluateCoupon(coupon, priced, { now: new Date() });
    if (r.ok) ({ discountMillimes: discount, freeShipping } = r);
    promo = { code: input.promoCode.toUpperCase(), ok: r.ok, message: r.ok ? coupon!.description : r.reason };
  }

  const zone = input.governorateId ? await zoneFor(input.governorateId) : null;
  const shipping = zone && lines.length ? shippingFor(zone, subtotal - discount, freeShipping) : null;
  return {
    lines, notices, subtotalMillimes: subtotal, discountMillimes: discount, shippingMillimes: shipping,
    totalMillimes: subtotal - discount + (shipping ?? 0), etaText: zone?.etaText ?? null, promo,
  };
}

async function customerContext(q: typeof db | Tx, couponId: string, phone: string) {
  const [[uses], [prior]] = await Promise.all([
    q.select({ n: sql<number>`count(*)::int` }).from(t.couponRedemptions)
      .where(and(eq(t.couponRedemptions.couponId, couponId), eq(t.couponRedemptions.phoneNormalized, phone), eq(t.couponRedemptions.status, "active"))),
    q.select({ n: sql<number>`count(*)::int` }).from(t.orders).where(and(eq(t.orders.phoneNormalized, phone), ne(t.orders.fulfilmentStatus, "cancelled"))),
  ]);
  return { customerUses: uses.n, hasPriorOrder: prior.n > 0 };
}

/** Fixed-window limit (private.rate_limit_hit). True while `key` is within `max` hits per `windowSeconds`. */
export async function rateLimit(key: string, max: number, windowSeconds: number) {
  const [r] = await db.execute<{ ok: boolean }>(sql`select private.rate_limit_hit(${key}, ${max}, ${windowSeconds}) as ok`);
  return r.ok;
}

async function zoneFor(governorateId: string) {
  if (!isUuid(governorateId)) return null;
  const g = (await readGovernorates()).find((x) => x.id === governorateId);
  return g ? (await readShippingZones()).find((z) => z.id === g.zoneId) ?? null : null;
}

const hash = (s: string) => createHash("sha256").update(s).digest("hex");
/** The confirmation-link token is derived from the checkout token, so a duplicate submit gets the same link back without storing the token. */
export function accessToken(checkoutToken: string) {
  const secret = process.env.ORDER_TOKEN_SECRET;
  if (!secret) throw new Error("ORDER_TOKEN_SECRET is not set");
  return createHmac("sha256", secret).update(checkoutToken).digest("base64url");
}
const REF = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";

export type PlaceOrderResult = { ok: true; reference: string; token: string } | { ok: false; error: string; quote?: Quote };
class Rollback extends Error {}
const BAG_CHANGED = "Your bag changed. Please review it and try again.";
const TOO_MANY_ORDERS = "Too many orders from this phone number. Please wait a few minutes and try again.";

export async function placeOrder(input: CheckoutInput): Promise<PlaceOrderResult> {
  const token = accessToken(input.checkoutToken);
  const done = async () => (await db.select({ reference: t.orders.reference })
    .from(t.orders).where(eq(t.orders.checkoutToken, input.checkoutToken)))[0];
  const placed = (o: { reference: string }): PlaceOrderResult => ({ ok: true, reference: o.reference, token });
  const prior = await done();
  if (prior) return placed(prior); // double submit: same order back

  const zone = await zoneFor(input.governorateId);
  if (!zone) return { ok: false, error: "Choose a governorate." };
  const quote = await quoteCart(input);
  if (quote.notices.length || !quote.lines.length) return { ok: false, error: BAG_CHANGED, quote };
  if (quote.promo && !quote.promo.ok) return { ok: false, error: quote.promo.message, quote };
  // Per phone: 5 placed orders per 10 min. Counts real orders, not attempts, so nobody can fill a stranger's quota by typing their number.
  // shortcut: two submits at the same instant can both pass the count; fine for an abuse cap, move into the transaction if it matters.
  const [recent] = await db.select({ n: sql<number>`count(*)::int` }).from(t.orders)
    .where(and(eq(t.orders.phoneNormalized, input.phone), sql`${t.orders.createdAt} > now() - interval '10 minutes'`));
  if (recent.n >= 5) return { ok: false, error: TOO_MANY_ORDERS };

  const reference = "EVO-" + Array.from({ length: 8 }, () => REF[randomInt(REF.length)]).join("");
  try {
    await db.transaction(async (tx) => {
      const [[method], [tax]] = await Promise.all([
        tx.select({ id: t.shippingMethods.id }).from(t.shippingMethods).where(eq(t.shippingMethods.code, "standard")),
        tx.select({ value: t.storeSettings.value }).from(t.storeSettings).where(eq(t.storeSettings.key, "tax")),
      ]);
      const vatBps = (tax?.value as { vat_rate_bps?: number } | undefined)?.vat_rate_bps ?? 0;

      // Lock the coupon first and re-check it with this customer's history (before this order exists, so it does not count itself).
      let couponId: string | null = null;
      if (quote.promo) {
        const [row] = await tx.select().from(t.coupons).where(eq(t.coupons.code, quote.promo.code)).for("update");
        const priced = quote.lines.map((l) => ({ variantId: l.variantId, lineTotalMillimes: l.unitPriceMillimes * l.quantity }));
        const r = evaluateCoupon(row ? toPromo(row) : null, priced, { now: new Date(), ...(row ? await customerContext(tx, row.id, input.phone) : {}) });
        if (!r.ok) throw new Rollback(r.reason);
        if (r.discountMillimes !== quote.discountMillimes) throw new Rollback(BAG_CHANGED);
        couponId = row.id;
      }

      const [order] = await tx.insert(t.orders).values({
        reference, checkoutToken: input.checkoutToken, accessTokenHash: hash(token), paymentMethod: input.paymentMethod,
        paymentStatus: "unpaid",
        customerName: input.customerName, phone: input.phone, phoneNormalized: input.phone, email: input.email || null,
        governorateId: input.governorateId, city: input.city, addressLine: input.addressLine, deliveryNotes: input.deliveryNotes || null,
        shippingMethodId: method?.id ?? null, subtotalMillimes: quote.subtotalMillimes, discountMillimes: quote.discountMillimes,
        shippingMillimes: quote.shippingMillimes ?? 0, taxIncludedMillimes: includedTax(quote.totalMillimes, vatBps), totalMillimes: quote.totalMillimes,
        couponCode: quote.promo?.code ?? null, termsAcceptedAt: new Date().toISOString(),
      }).returning({ id: t.orders.id });

      const skus = new Map((await tx.select({ id: t.productVariants.id, sku: t.productVariants.sku }).from(t.productVariants)
        .where(inArray(t.productVariants.id, quote.lines.map((l) => l.variantId)))).map((r) => [r.id, r.sku]));
      await tx.insert(t.orderItems).values(quote.lines.map((l) => ({
        orderId: order.id, variantId: l.variantId, productId: l.productId, productName: l.name, sku: skus.get(l.variantId) ?? "", colorName: l.colorName,
        size: l.size, imagePath: mediaPath(l.image), unitPriceMillimes: l.unitPriceMillimes, quantity: l.quantity, lineTotalMillimes: l.unitPriceMillimes * l.quantity,
      })));
      await tx.insert(t.orderEvents).values({ orderId: order.id, type: "status_change", toStatus: "pending_confirmation", note: "Order placed" });
      // Lock variants in id order so two orders sharing variants cannot deadlock.
      for (const l of [...quote.lines].sort((a, b) => a.variantId.localeCompare(b.variantId))) {
        const r = await moveStock(tx, { variantId: l.variantId, delta: -l.quantity, reason: "order", note: reference, orderId: order.id });
        if (!r.ok) throw new Rollback(BAG_CHANGED);
      }
      if (couponId) {
        await tx.update(t.coupons).set({ usesCount: sql`${t.coupons.usesCount} + 1` }).where(eq(t.coupons.id, couponId));
        await tx.insert(t.couponRedemptions).values({ couponId, orderId: order.id, phoneNormalized: input.phone, discountMillimes: quote.discountMillimes });
      }
    });
  } catch (e) {
    const again = await done(); // a concurrent duplicate submit won the checkout_token unique key
    if (again) return placed(again);
    if (e instanceof Rollback) return { ok: false, error: e.message };
    throw e;
  }
  return placed({ reference });
}

/** The confirmation page needs the reference AND the token given at placement (constant-time compare). */
export async function getOrderForConfirmation(reference: string, token: string) {
  // The link expires after 30 days: a forwarded or leaked link stops showing name, phone and address. Track order (reference + phone) still works.
  const [o] = await db.select({ h: t.orders.accessTokenHash }).from(t.orders)
    .where(and(eq(t.orders.reference, reference), sql`${t.orders.createdAt} > now() - interval '30 days'`));
  if (!o || !timingSafeEqual(Buffer.from(o.h, "hex"), Buffer.from(hash(token), "hex"))) return null;
  return readOrder(eq(t.orders.reference, reference));
}

/** PLAN.md §13: true exactly once per order, so the Purchase event never fires twice (reloads, shared links, two tabs). */
export async function claimPurchaseTracking(orderId: string) {
  const rows = await db.update(t.orders).set({ purchaseTrackedAt: sql`now()` })
    .where(and(eq(t.orders.id, orderId), isNull(t.orders.purchaseTrackedAt))).returning({ id: t.orders.id });
  return rows.length === 1;
}

/** `phone` is already normalised (+216…). */
export async function trackOrder(reference: string, phone: string): Promise<TrackedOrder | null> {
  const o = await readOrder(and(eq(t.orders.reference, reference), eq(t.orders.phoneNormalized, phone)));
  return o ? { reference: o.reference, fulfilmentStatus: o.fulfilmentStatus, paymentStatus: o.paymentStatus, paymentMethod: o.paymentMethod,
    city: o.city, items: o.items, totalMillimes: o.totalMillimes, placedAt: o.placedAt } : null;
}
