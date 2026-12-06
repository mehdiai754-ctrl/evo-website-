// Admin dashboard figures (PLAN.md §12 definitions). Pure: the caller passes the rows; Phase 2 swaps this for SQL aggregates.
import { sum, type Millimes } from "@/lib/money";
import type { Order, Payment, Product, PromoCode } from "@/server/data/types";

const live = (o: Order) => o.fulfilmentStatus !== "cancelled";
const total = (xs: Payment[], kind: Payment["kind"]) => sum(xs.filter((p) => p.kind === kind).map((p) => p.amountMillimes));

export interface PromoStats { code: string; uses: number; discountMillimes: Millimes; revenueMillimes: Millimes }

/** Redemptions of a code = its non-cancelled orders. */
export function promoStats(code: string, orders: Order[]): PromoStats {
  const xs = orders.filter((o) => live(o) && o.couponCode === code);
  return { code, uses: xs.length, discountMillimes: sum(xs.map((o) => o.discountMillimes)), revenueMillimes: sum(xs.map((o) => o.totalMillimes)) };
}

export function buildReport(
  { orders, payments, products, promoCodes }: { orders: Order[]; payments: Payment[]; products: Product[]; promoCodes: PromoCode[] },
  now: Date,
  trendDays = 14,
) {
  const kept = orders.filter(live);
  const cod = new Set(orders.filter((o) => o.paymentMethod === "cod").map((o) => o.id));
  const gross = sum(kept.map((o) => o.subtotalMillimes));
  const refunds = total(payments, "refund");

  const qty = new Map<string, { name: string; quantity: number }>();
  for (const o of kept) for (const it of o.items) {
    const row = qty.get(it.productId) ?? { name: it.productName, quantity: 0 };
    row.quantity += it.quantity;
    qty.set(it.productId, row);
  }

  // Daily sales (order totals, non-cancelled) for the last `trendDays` UTC days, oldest first.
  const today = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  const trend = Array.from({ length: trendDays }, (_, i) => {
    const start = today - (trendDays - 1 - i) * 86_400_000;
    const day = kept.filter((o) => { const t = Date.parse(o.placedAt); return t >= start && t < start + 86_400_000; });
    return { date: new Date(start).toISOString().slice(0, 10), totalMillimes: sum(day.map((o) => o.totalMillimes)), orders: day.length };
  });

  return {
    grossMillimes: gross,
    discountsMillimes: sum(kept.map((o) => o.discountMillimes)),
    refundsMillimes: refunds,
    netMillimes: total(payments, "charge") - refunds,
    codCollectedMillimes: total(payments.filter((p) => cod.has(p.orderId)), "charge"),
    codUncollectedMillimes: sum(orders
      .filter((o) => o.paymentMethod === "cod" && live(o) && o.fulfilmentStatus !== "returned" && (o.paymentStatus === "unpaid" || o.paymentStatus === "pending"))
      .map((o) => o.totalMillimes)),
    orders: orders.length,
    pending: orders.filter((o) => o.fulfilmentStatus === "pending_confirmation").length,
    completed: orders.filter((o) => o.fulfilmentStatus === "delivered").length,
    cancelled: orders.length - kept.length,
    aovMillimes: kept.length ? Math.round(sum(kept.map((o) => o.totalMillimes)) / kept.length) : 0,
    bestSellers: [...qty.entries()].map(([productId, r]) => ({ productId, ...r })).sort((a, b) => b.quantity - a.quantity).slice(0, 5),
    recentOrders: [...orders].sort((a, b) => b.placedAt.localeCompare(a.placedAt)).slice(0, 6),
    trend,
    lowStock: products.flatMap((p) => p.variants.filter((v) => v.active && v.stockOnHand <= v.lowStockThreshold)
      .map((v) => ({ productId: p.id, productName: p.name, sku: v.sku, label: `${v.colorName} / ${v.size}`, stockOnHand: v.stockOnHand })))
      .sort((a, b) => a.stockOnHand - b.stockOnHand),
    promos: promoCodes.map((c) => promoStats(c.code, orders)).sort((a, b) => b.uses - a.uses),
  };
}

export type Report = ReturnType<typeof buildReport>;

/** /admin/analytics breakdowns, from store orders only (PLAN.md: never GA4 numbers here). Non-cancelled orders; line totals before discount. */
export function storeAnalytics(orders: Order[], products: Product[], governorateName: (id: string) => string) {
  const kept = orders.filter(live);
  const categoryOf = new Map(products.map((p) => [p.id, p.category]));
  const tally = <K extends string>(rows: [K, Millimes, number][]) => {
    const m = new Map<K, { key: K; salesMillimes: Millimes; count: number }>();
    for (const [key, amount, n] of rows) {
      const r = m.get(key) ?? { key, salesMillimes: 0, count: 0 };
      r.salesMillimes += amount;
      r.count += n;
      m.set(key, r);
    }
    return [...m.values()].sort((a, b) => b.salesMillimes - a.salesMillimes);
  };
  return {
    orders: kept.length,
    units: kept.reduce((n, o) => n + o.items.reduce((k, it) => k + it.quantity, 0), 0),
    byCategory: tally(kept.flatMap((o) => o.items.map((it) => [categoryOf.get(it.productId) ?? "Other", it.lineTotalMillimes, it.quantity] as [string, Millimes, number]))),
    byGovernorate: tally(kept.map((o) => [governorateName(o.governorateId), o.totalMillimes, 1] as [string, Millimes, number])),
    byPaymentMethod: tally(kept.map((o) => [o.paymentMethod === "cod" ? "Cash on delivery" : "Konnect (card)", o.totalMillimes, 1] as [string, Millimes, number])),
    couponOrderShare: kept.length ? kept.filter((o) => o.couponCode).length / kept.length : 0,
  };
}
