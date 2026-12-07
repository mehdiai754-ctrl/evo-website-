"use server";
import { requireAdmin } from "@/server/auth/require-admin";
import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { promoState } from "@/components/admin/promo-bits";
import { toCsv } from "@/lib/csv";
import { promoFormSchema } from "@/lib/validation/promo";
import { createPromoCode, duplicatePromoCode, getPromoStats, listPromoCodes, setPromoActive, updatePromoCode } from "@/server/data";

// `values` echoes the submission: React resets the form after an action, and the inputs fall back to these.
export type PromoFormState = { error?: string; fieldErrors?: Record<string, string>; values?: Record<string, string> } | null;

export async function savePromoAction(_: PromoFormState, formData: FormData): Promise<PromoFormState> {
  const admin = await requireAdmin();
  const id = formData.get("id");
  const raw = Object.fromEntries(formData);
  const values = Object.fromEntries(Object.entries(raw).map(([k, v]) => [k, String(v)]));
  const parsed = promoFormSchema.safeParse(raw);
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const i of parsed.error.issues) fieldErrors[String(i.path[0])] ??= i.message;
    return { error: "Please check the highlighted fields.", fieldErrors, values };
  }
  const r = typeof id === "string" && id ? await updatePromoCode(id, parsed.data, admin.id) : await createPromoCode(parsed.data, admin.id);
  if (!r.ok) return { error: r.error, fieldErrors: r.field ? { [r.field]: r.error } : undefined, values };
  redirect(`/admin/promo-codes/${r.id}?done=Saved.`);
}

export async function duplicatePromoAction(formData: FormData) {
  const admin = await requireAdmin();
  const r = await duplicatePromoCode(String(formData.get("id")), admin.id);
  if (r.ok) redirect(`/admin/promo-codes/${r.id}?done=${encodeURIComponent("Copy created (inactive). Edit it, then activate.")}`);
}

export async function togglePromoAction(formData: FormData) {
  const admin = await requireAdmin();
  await setPromoActive(String(formData.get("id")), formData.get("active") === "true", admin.id);
  refresh();
}

export async function exportPromoCsvAction(): Promise<string> {
  await requireAdmin();
  const tnd = (m: number | null) => (m === null ? null : (m / 1000).toFixed(3));
  const now = Date.now();
  const rows = await Promise.all((await listPromoCodes()).map(async (c) => {
    const s = await getPromoStats(c.code);
    return [c.code, c.description, c.type, c.type === "percent" ? c.value / 100 : c.type === "fixed" ? tnd(c.value) : null, c.startsAt.slice(0, 10), c.endsAt?.slice(0, 10) ?? null,
      tnd(c.minSubtotalMillimes), tnd(c.maxDiscountMillimes), c.usageLimit, c.perCustomerLimit, c.eligibility, promoState(c, now), s.uses, tnd(s.discountMillimes), tnd(s.revenueMillimes)];
  }));
  return toCsv([["code", "description", "type", "value", "starts", "ends", "min_subtotal_tnd", "max_discount_tnd", "usage_limit", "per_customer_limit",
    "eligibility", "state", "uses", "discount_tnd", "revenue_tnd"], ...rows]);
}
