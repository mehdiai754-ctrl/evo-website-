"use server";
import { redirect } from "next/navigation";
import { requireAdmin } from "@/server/auth/require-admin";
import { adjustmentSchema } from "@/lib/validation/catalog";
import { adjustStock } from "@/server/data";
import { failed, parseForm, refreshStore, type FormState } from "../_lib/form";

export async function adjustStockAction(_: FormState, fd: FormData): Promise<FormState> {
  const admin = await requireAdmin();
  const p = parseForm(adjustmentSchema, fd);
  if (!p.ok) return p.state;
  const r = await adjustStock(p.data, admin.id);
  if (!r.ok) return failed(fd, r.error, "delta");
  refreshStore();
  // The message travels in the URL: the store refresh re-renders this page, which can remount the form and drop its state.
  redirect(`/admin/inventory?variant=${p.data.variantId}&done=${encodeURIComponent(`Stock updated: now ${r.stockAfter}.`)}#adjust`);
}
