"use server";
// Rate limits (PLAN.md §16): orders 5 / 10 min per IP and 5 placed orders / 10 min per phone; promo codes and tracking 10 / min per IP.
import { revalidateTag } from "next/cache";
import { SITE_URL } from "@/lib/site";
import { formatTND } from "@/lib/money";
import { clientIp } from "@/server/client-ip";
import { z } from "zod";
import { cartLineSchema, checkoutSchema, trackOrderSchema } from "@/lib/validation/checkout";
import {
  claimPurchaseTracking, getOrderForConfirmation, listGovernorates, placeOrder, quoteCart, rateLimit, STORE_TAG, trackOrder, type PlaceOrderResult, type Quote, type TrackedOrder,
} from "@/server/data";

const quoteSchema = z.object({
  lines: z.array(cartLineSchema).max(50),
  governorateId: z.string().max(40).optional(),
  promoCode: z.string().trim().toUpperCase().max(32).optional(),
});

const SLOW_DOWN = "Too many attempts. Please wait a minute and try again.";

export async function quoteAction(raw: unknown): Promise<Quote | null> {
  const r = quoteSchema.safeParse(raw);
  if (!r.success) return null;
  const input = r.data;
  // Only quotes carrying a code count, so changing quantities or governorate is never limited.
  const ip = input.promoCode ? await clientIp() : null;
  if (input.promoCode && (!ip || !(await rateLimit(`promo:${ip}`, 10, 60)))) {
    const q = await quoteCart({ ...input, promoCode: undefined });
    return { ...q, promo: { code: input.promoCode, ok: false, message: SLOW_DOWN } };
  }
  return quoteCart(input);
}

export type CheckoutResult = PlaceOrderResult | { ok: false; error: string; fieldErrors: Record<string, string> };

export async function placeOrderAction(raw: unknown): Promise<CheckoutResult> {
  const r = checkoutSchema.safeParse(raw);
  if (!r.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of r.error.issues) fieldErrors[String(issue.path[0])] ??= issue.message;
    return { ok: false, error: "Please check the highlighted fields.", fieldErrors };
  }
  // The per-phone limit counts placed orders inside placeOrder: a phone bucket charged per attempt let anyone lock a stranger out.
  const ip = await clientIp();
  if (!ip || !(await rateLimit(`order:ip:${ip}`, 5, 600))) return { ok: false, error: SLOW_DOWN };
  const placed = await placeOrder(r.data);
  // Expire now (stock badges, best sellers). Not "max": stale-while-revalidate let reads right after an admin save serve the pre-save store.
  if (placed.ok) {
    revalidateTag(STORE_TAG, { expire: 0 });
    const topic = process.env.NTFY_TOPIC;
    // Awaited, not after(): on Netlify the function froze before the after() push went out. Timeout + catch so ntfy never fails or stalls the order.
    // shortcut: a double submit of the same order pushes twice, fine for a heads-up; dedupe if it gets noisy.
    if (topic) await orderText(placed.reference, placed.token).then((body) => fetch(`https://ntfy.sh/${topic}`, {
      method: "POST",
      body,
      // NTFY_TOKEN: an ntfy access token for a reserved topic, so only the shop's account can read the customer's details.
      headers: { Title: "New EVO order", Tags: "package", Click: `${SITE_URL}/admin/orders`, ...(process.env.NTFY_TOKEN && { Authorization: `Bearer ${process.env.NTFY_TOKEN}` }) },
      signal: AbortSignal.timeout(3000),
    })).catch((e) => console.error("ntfy failed", e));
  }
  return placed;
}

/** The whole order as the push body: customer, address, items, totals (read back from the DB, so server prices). */
async function orderText(reference: string, token: string) {
  const [o, govs] = await Promise.all([getOrderForConfirmation(reference, token), listGovernorates()]);
  if (!o) return reference;
  return [
    `${o.reference} · ${formatTND(o.totalMillimes)} (COD)`,
    "",
    o.customerName,
    o.phone,
    o.email,
    `${o.addressLine}, ${o.city}, ${govs.find((g) => g.id === o.governorateId)?.name ?? o.governorateId}`,
    o.deliveryNotes && `Notes: ${o.deliveryNotes}`,
    "",
    ...o.items.map((i) => `${i.quantity} × ${i.productName} (${i.colorName} / ${i.size}) · ${formatTND(i.lineTotalMillimes)}`),
    "",
    `Subtotal ${formatTND(o.subtotalMillimes)}`,
    o.discountMillimes > 0 && `Discount −${formatTND(o.discountMillimes)}${o.couponCode ? ` (${o.couponCode})` : ""}`,
    `Shipping ${formatTND(o.shippingMillimes)}`,
    `Total ${formatTND(o.totalMillimes)}`,
  ].filter((l) => l !== null && l !== false && l !== undefined).join("\n");
}

export async function trackOrderAction(raw: unknown): Promise<{ order: TrackedOrder } | { error: string }> {
  const ip = await clientIp();
  if (!ip || !(await rateLimit(`track:${ip}`, 10, 60))) return { error: SLOW_DOWN };
  const r = trackOrderSchema.safeParse(raw);
  // One generic message whether the format, the reference or the phone is wrong (no order enumeration).
  const order = r.success ? await trackOrder(r.data.reference, r.data.phone) : null;
  return order ? { order } : { error: "We could not find an order with that reference and phone number." };
}

/** B7: the confirmation page's client claims the one-time Purchase right before dispatching it (true once per order). Needs the order token. */
export async function claimPurchaseAction(reference: unknown, token: unknown): Promise<boolean> {
  if (typeof reference !== "string" || typeof token !== "string" || reference.length > 20 || token.length > 200) return false;
  const order = await getOrderForConfirmation(reference, token);
  return !!order && claimPurchaseTracking(order.id);
}
