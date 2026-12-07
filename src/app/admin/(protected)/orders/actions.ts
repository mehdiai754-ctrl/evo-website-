"use server";
import { requireAdmin } from "@/server/auth/require-admin";
import { redirect } from "next/navigation";
import { z } from "zod";
import { refundSchema } from "@/lib/validation/promo";
import { applyOrderAction, type OrderAction } from "@/server/data";
import { STATUS_LABEL } from "@/server/services/orders";

const statusEnum = z.enum(Object.keys(STATUS_LABEL) as [keyof typeof STATUS_LABEL, ...(keyof typeof STATUS_LABEL)[]]);
const schema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("status"), to: statusEnum }),
  z.object({ type: z.literal("collect") }),
  refundSchema.extend({ type: z.literal("refund") }),
  z.object({ type: z.literal("note"), text: z.string().trim().min(1, "Write a note first.").max(1000) }),
]);

const DONE: Record<OrderAction["type"], string> = { status: "Status updated.", collect: "Payment recorded.", refund: "Refund recorded.", note: "Note added." };

export async function orderAction(formData: FormData) {
  const admin = await requireAdmin();
  const id = String(formData.get("id") ?? "");
  const back = (key: "error" | "done", msg: string) => redirect(`/admin/orders/${encodeURIComponent(id)}?${key}=${encodeURIComponent(msg)}`);
  const parsed = schema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return back("error", parsed.error.issues[0].message);
  const d = parsed.data;
  const action: OrderAction = d.type === "refund" ? { type: "refund", amountMillimes: d.amount, note: d.note } : d;
  // PLAN.md §8: money going out is owner-only (staff cannot edit payments under RLS either).
  if (action.type === "refund" && admin.role !== "owner") return back("error", "Only the owner can record refunds.");
  const r = await applyOrderAction(id, action, admin.id);
  if (!r.ok) return back("error", r.error);
  back("done", DONE[action.type]);
}
