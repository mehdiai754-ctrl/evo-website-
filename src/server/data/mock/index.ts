// Phase 1 in-memory implementation of the data layer. Mutations (added in F6/F8/F9) edit these arrays and reset on server restart.
import { createHash, randomInt, randomUUID, timingSafeEqual } from "node:crypto";
import * as db from "./seed";
import type { Order, OrderFilter, Product, ProductFilter, Quote, QuoteLine, TrackedOrder } from "../types";
import { sum } from "@/lib/money";
import type { CheckoutInput } from "@/lib/validation/checkout";
import { evaluateCoupon, shippingFor } from "@/server/services/promo";
import { moveStock } from "./inventory";

const published = <T extends { status: string }>(xs: T[]) => xs.filter((x) => x.status === "published");
export const effectivePrice = (p: Product) => p.salePriceMillimes ?? p.priceMillimes;

export async function listProducts(f: ProductFilter = {}): Promise<Product[]> {
  let xs = published(db.products);
  if (f.collection) {
    const ids = new Set(db.collections.find((c) => c.slug === f.collection)?.productIds ?? []);
    xs = xs.filter((p) => ids.has(p.id));
  }
  if (f.category) xs = xs.filter((p) => p.category.toLowerCase() === f.category!.toLowerCase());
  if (f.q) {
    const q = f.q.toLowerCase();
    xs = xs.filter((p) => p.name.toLowerCase().includes(q) || p.description.toLowerCase().includes(q));
  }
  // Size, colour and stock must all hold on the SAME variant ("Black in M, in stock").
  const color = f.color?.toLowerCase();
  if (f.size || color || f.inStock) {
    xs = xs.filter((p) => p.variants.some((v) =>
      v.active && (!f.size || v.size === f.size) && (!color || v.colorName.toLowerCase() === color) && (!f.inStock || v.stockOnHand > 0)));
  }
  if (f.minMillimes !== undefined) xs = xs.filter((p) => effectivePrice(p) >= f.minMillimes!);
  if (f.maxMillimes !== undefined) xs = xs.filter((p) => effectivePrice(p) <= f.maxMillimes!);
  const sorted = [...xs];
  if (f.sort === "price_asc") sorted.sort((a, b) => effectivePrice(a) - effectivePrice(b));
  else if (f.sort === "price_desc") sorted.sort((a, b) => effectivePrice(b) - effectivePrice(a));
  else if (f.sort === "new") sorted.sort((a, b) => b.publishedAt.localeCompare(a.publishedAt));
  return sorted;
}

export async function getProductBySlug(slug: string) {
  return published(db.products).find((p) => p.slug === slug) ?? null;
}

export async function getProductsByIds(ids: string[]) {
  return ids.map((id) => db.products.find((p) => p.id === id)).filter((p): p is Product => !!p && p.status === "published");
}

export async function listBestSellers(limit = 8) {
  const qty = new Map<string, number>();
  for (const o of db.orders) {
    if (o.fulfilmentStatus === "cancelled") continue;
    for (const it of o.items) qty.set(it.productId, (qty.get(it.productId) ?? 0) + it.quantity);
  }
  return published(db.products).sort((a, b) => (qty.get(b.id) ?? 0) - (qty.get(a.id) ?? 0)).slice(0, limit);
}

export const listCollections = async () => published(db.collections);
export const getCollectionBySlug = async (slug: string) => published(db.collections).find((c) => c.slug === slug) ?? null;
export const listLookbooks = async () => published(db.lookbooks);
export const getLookbookBySlug = async (slug: string) => published(db.lookbooks).find((l) => l.slug === slug) ?? null;
export const getHomepageSections = async () => db.homepageSections.filter((s) => s.visible);
export const listGovernorates = async () => db.governorates;
export const listShippingZones = async () => db.shippingZones;

export async function getShippingZoneForGovernorate(governorateId: string) {
  const g = db.governorates.find((x) => x.id === governorateId);
  return g ? db.shippingZones.find((z) => z.id === g.zoneId) ?? null : null;
}

export const listPromoCodes = async () => db.promoCodes;
export const getPromoCodeByCode = async (code: string) => db.promoCodes.find((p) => p.code === code.trim().toUpperCase()) ?? null;

export async function listOrders(f: OrderFilter = {}): Promise<Order[]> {
  let xs = [...db.orders].sort((a, b) => b.placedAt.localeCompare(a.placedAt));
  if (f.status) xs = xs.filter((o) => o.fulfilmentStatus === f.status);
  if (f.paymentMethod) xs = xs.filter((o) => o.paymentMethod === f.paymentMethod);
  if (f.q) {
    const q = f.q.toLowerCase();
    xs = xs.filter((o) => o.reference.toLowerCase().includes(q) || o.customerName.toLowerCase().includes(q) || o.phone.includes(q));
  }
  return xs;
}

export const getOrderByReference = async (reference: string) => db.orders.find((o) => o.reference === reference) ?? null;

// ---- Cart, checkout and orders (F6). Phase 2 (B4) moves this into one DB transaction with row locks.

const live = (o: Order) => o.fulfilmentStatus !== "cancelled";

/** Re-prices the cart from the catalogue (never trusts client prices), caps quantities at stock, applies promo and shipping. */
export async function quoteCart(input: { lines: { variantId: string; quantity: number }[]; governorateId?: string; promoCode?: string; phone?: string }): Promise<Quote> {
  const notices: string[] = [];
  const lines: QuoteLine[] = [];
  for (const { variantId, quantity } of input.lines) {
    const product = db.products.find((p) => p.status === "published" && p.variants.some((v) => v.id === variantId));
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
    const mine = input.phone ? db.orders.filter((o) => o.phone === input.phone && live(o)) : undefined;
    const r = evaluateCoupon(coupon, priced, {
      now: new Date(),
      customerUses: mine?.filter((o) => o.couponCode === coupon?.code).length,
      hasPriorOrder: mine && mine.length > 0,
    });
    if (r.ok) ({ discountMillimes: discount, freeShipping } = r);
    promo = { code: input.promoCode.toUpperCase(), ok: r.ok, message: r.ok ? coupon!.description : r.reason };
  }

  const zone = input.governorateId ? await getShippingZoneForGovernorate(input.governorateId) : null;
  const shipping = zone && lines.length ? shippingFor(zone, subtotal - discount, freeShipping) : null;
  return {
    lines, notices, subtotalMillimes: subtotal, discountMillimes: discount, shippingMillimes: shipping,
    totalMillimes: subtotal - discount + (shipping ?? 0), etaText: zone?.etaText ?? null, promo,
  };
}

const confirmTokens = new Map<string, string>(); // reference → sha256(token)
const byCheckoutToken = new Map<string, { reference: string; token: string }>();
const hash = (t: string) => createHash("sha256").update(t).digest();
const REF = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";

export type PlaceOrderResult = { ok: true; reference: string; token: string } | { ok: false; error: string; quote?: Quote };

export async function placeOrder(input: CheckoutInput): Promise<PlaceOrderResult> {
  const done = byCheckoutToken.get(input.checkoutToken);
  if (done) return { ok: true, ...done }; // double submit: same order back

  const gov = db.governorates.find((g) => g.id === input.governorateId);
  if (!gov) return { ok: false, error: "Choose a governorate." };
  if (input.paymentMethod !== "cod") return { ok: false, error: "Card payment is coming soon. Please choose cash on delivery." };

  const quote = await quoteCart(input);
  if (quote.notices.length || !quote.lines.length) return { ok: false, error: "Your bag changed. Please review it and try again.", quote };
  if (quote.promo && !quote.promo.ok) return { ok: false, error: quote.promo.message, quote };

  let reference: string;
  do reference = "EVO-" + Array.from({ length: 8 }, () => REF[randomInt(REF.length)]).join("");
  while (db.orders.some((o) => o.reference === reference));

  // Synchronous from here on: re-check stock so two interleaved submits cannot oversell.
  const variantOf = (l: QuoteLine) => db.products.find((p) => p.id === l.productId)!.variants.find((v) => v.id === l.variantId)!;
  if (quote.lines.some((l) => variantOf(l).stockOnHand < l.quantity)) return { ok: false, error: "Your bag changed. Please review it and try again." };
  const orderId = `o${randomUUID()}`;
  for (const l of quote.lines) moveStock(l.variantId, -l.quantity, "order", reference, orderId);
  if (quote.promo) db.promoCodes.find((c) => c.code === quote.promo!.code)!.usesCount++;

  db.orders.push({
    id: orderId, reference, fulfilmentStatus: "pending_confirmation", paymentStatus: "unpaid", paymentMethod: "cod",
    customerName: input.customerName, phone: input.phone, email: input.email || null,
    governorateId: gov.id, city: input.city, addressLine: input.addressLine, deliveryNotes: input.deliveryNotes || null,
    items: quote.lines.map((l) => ({
      variantId: l.variantId, productId: l.productId, productName: l.name, sku: variantOf(l).sku, colorName: l.colorName, size: l.size,
      image: l.image, unitPriceMillimes: l.unitPriceMillimes, quantity: l.quantity, lineTotalMillimes: l.unitPriceMillimes * l.quantity,
    })),
    subtotalMillimes: quote.subtotalMillimes, discountMillimes: quote.discountMillimes, shippingMillimes: quote.shippingMillimes ?? 0,
    totalMillimes: quote.totalMillimes, couponCode: quote.promo?.code ?? null, placedAt: new Date().toISOString(),
  });

  const token = randomUUID();
  confirmTokens.set(reference, hash(token).toString("hex"));
  byCheckoutToken.set(input.checkoutToken, { reference, token });
  return { ok: true, reference, token };
}

/** The confirmation page needs the reference AND the token given at placement (constant-time compare). */
export async function getOrderForConfirmation(reference: string, token: string) {
  const stored = confirmTokens.get(reference);
  if (!stored || !timingSafeEqual(Buffer.from(stored, "hex"), hash(token))) return null;
  return getOrderByReference(reference);
}

export async function trackOrder(reference: string, phone: string): Promise<TrackedOrder | null> {
  const o = db.orders.find((x) => x.reference === reference && x.phone === phone);
  return o ? { reference: o.reference, fulfilmentStatus: o.fulfilmentStatus, paymentStatus: o.paymentStatus, paymentMethod: o.paymentMethod,
    city: o.city, items: o.items, totalMillimes: o.totalMillimes, placedAt: o.placedAt } : null;
}
export * from "./admin";
export * from "./catalog";
