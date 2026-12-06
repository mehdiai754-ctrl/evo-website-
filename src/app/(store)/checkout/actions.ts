"use server";
// shortcut: no rate limiting in the Phase 1 demo; PLAN.md §16 limits (orders 5/10 min, promo + tracking 10/min) land in B4.
import { z } from "zod";
import { normalizeTnPhone } from "@/lib/phone";
import { cartLineSchema, checkoutSchema, trackOrderSchema } from "@/lib/validation/checkout";
import { placeOrder, quoteCart, trackOrder, type PlaceOrderResult, type Quote, type TrackedOrder } from "@/server/data";

const quoteSchema = z.object({
  lines: z.array(cartLineSchema).max(50),
  governorateId: z.string().max(40).optional(),
  promoCode: z.string().trim().toUpperCase().max(32).optional(),
  phone: z.string().max(30).optional(),
});

export async function quoteAction(raw: unknown): Promise<Quote | null> {
  const r = quoteSchema.safeParse(raw);
  if (!r.success) return null;
  const { phone, ...rest } = r.data;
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
  return placeOrder(r.data);
}

export async function trackOrderAction(raw: unknown): Promise<{ order: TrackedOrder } | { error: string }> {
  const r = trackOrderSchema.safeParse(raw);
  // One generic message whether the format, the reference or the phone is wrong (no order enumeration).
  const order = r.success ? await trackOrder(r.data.reference, r.data.phone) : null;
  return order ? { order } : { error: "We could not find an order with that reference and phone number." };
}
