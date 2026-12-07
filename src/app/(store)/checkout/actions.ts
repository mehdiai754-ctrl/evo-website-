"use server";
// Rate limits (PLAN.md §16): orders 5 / 10 min per IP and per phone; promo codes and tracking 10 / min per IP.
import { revalidateTag } from "next/cache";
import { clientIp } from "@/server/client-ip";
import { z } from "zod";
import { normalizeTnPhone } from "@/lib/phone";
import { cartLineSchema, checkoutSchema, trackOrderSchema } from "@/lib/validation/checkout";
import {
  claimPurchaseTracking, getOrderForConfirmation, placeOrder, quoteCart, rateLimit, STORE_TAG, trackOrder, type PlaceOrderResult, type Quote, type TrackedOrder,
} from "@/server/data";

const quoteSchema = z.object({
  lines: z.array(cartLineSchema).max(50),
  governorateId: z.string().max(40).optional(),
  promoCode: z.string().trim().toUpperCase().max(32).optional(),
  phone: z.string().max(30).optional(),
});

const SLOW_DOWN = "Too many attempts. Please wait a minute and try again.";

export async function quoteAction(raw: unknown): Promise<Quote | null> {
  const r = quoteSchema.safeParse(raw);
  if (!r.success) return null;
  const { phone, ...rest } = r.data;
  // Only quotes carrying a code count, so changing quantities or governorate is never limited.
  if (rest.promoCode && !(await rateLimit(`promo:${await clientIp()}`, 10, 60))) {
    const q = await quoteCart({ ...rest, promoCode: undefined });
    return { ...q, promo: { code: rest.promoCode, ok: false, message: SLOW_DOWN } };
  }
  return quoteCart({ ...rest, phone: (phone && normalizeTnPhone(phone)) || undefined });
}

export type CheckoutResult = PlaceOrderResult | { ok: false; error: string; fieldErrors: Record<string, string> };

export async function placeOrderAction(raw: unknown): Promise<CheckoutResult> {
  const r = checkoutSchema.safeParse(raw);
  if (!r.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of r.error.issues) fieldErrors[String(issue.path[0])] ??= issue.message;
    return { ok: false, error: "Please check the highlighted fields.", fieldErrors };
  }
  const ip = await clientIp();
  const [byIp, byPhone] = await Promise.all([rateLimit(`order:ip:${ip}`, 5, 600), rateLimit(`order:phone:${r.data.phone}`, 5, 600)]);
  if (!byIp || !byPhone) return { ok: false, error: SLOW_DOWN };
  const placed = await placeOrder(r.data);
  // Expire now (stock badges, best sellers). Not "max": stale-while-revalidate let reads right after an admin save serve the pre-save store.
  if (placed.ok) revalidateTag(STORE_TAG, { expire: 0 });
  return placed;
}

export async function trackOrderAction(raw: unknown): Promise<{ order: TrackedOrder } | { error: string }> {
  if (!(await rateLimit(`track:${await clientIp()}`, 10, 60))) return { error: SLOW_DOWN };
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
