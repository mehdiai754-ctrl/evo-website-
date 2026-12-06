"use server";
import { adjustmentSchema } from "@/lib/validation/catalog";
import { adjustStock, listInventory } from "@/server/data";
import { failed, parseForm, revalidateCatalog, type FormState } from "../_lib/form";

export async function adjustStockAction(_: FormState, fd: FormData): Promise<FormState> {
  const p = parseForm(adjustmentSchema, fd);
  if (!p.ok) return p.state;
  const r = await adjustStock(p.data);
  if (!r.ok) return failed(fd, r.error, "delta");
  await revalidateCatalog((await listInventory()).find((x) => x.variant.id === p.data.variantId)?.product.slug);
  return { ok: `Stock updated: now ${r.stockAfter}.` };
}
