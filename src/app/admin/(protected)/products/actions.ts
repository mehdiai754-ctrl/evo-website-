"use server";
import { redirect } from "next/navigation";
import { productFormSchema } from "@/lib/validation/catalog";
import { duplicateProduct, getAdminProduct, saveProduct, setProductStatus } from "@/server/data";
import { failed, parseForm, revalidateCatalog, type FormState } from "../_lib/form";

const STATUSES = ["draft", "published", "archived"] as const;

// shortcut: no requireAdmin/audit log in Phase 1; B2/B3 add both here.
export async function saveProductAction(_: FormState, fd: FormData): Promise<FormState> {
  const id = String(fd.get("id") ?? "") || null;
  const p = parseForm(productFormSchema, fd, ["collectionIds"]);
  if (!p.ok) return p.state;
  const oldSlug = id ? (await getAdminProduct(id))?.slug : null;
  const r = await saveProduct(id, p.data);
  if (!r.ok) return failed(fd, r.error, r.field);
  await revalidateCatalog(oldSlug, p.data.slug);
  redirect(`/admin/products/${r.id}?done=Saved.`);
}

export async function duplicateProductAction(fd: FormData) {
  const r = await duplicateProduct(String(fd.get("id")));
  if (r.ok) redirect(`/admin/products/${r.id}?done=${encodeURIComponent("Draft copy created with zero stock. Edit, then publish.")}`);
}

export async function setProductStatusAction(fd: FormData) {
  const id = String(fd.get("id"));
  const status = STATUSES.find((s) => s === fd.get("status"));
  if (!status) return;
  const r = await setProductStatus(id, status);
  await revalidateCatalog((await getAdminProduct(id))?.slug);
  redirect(`/admin/products/${id}?${r.ok ? `done=${status === "published" ? "Published." : "Status updated."}` : `error=${encodeURIComponent(r.error)}`}`);
}
