"use server";
import { requireAdmin } from "@/server/auth/require-admin";
import { redirect } from "next/navigation";
import { productFormSchema } from "@/lib/validation/catalog";
import { duplicateProduct, saveProduct, setProductStatus } from "@/server/data";
import { failed, parseForm, refreshStore, type FormState } from "../_lib/form";

const STATUSES = ["draft", "published", "archived"] as const;

export async function saveProductAction(_: FormState, fd: FormData): Promise<FormState> {
  const admin = await requireAdmin();
  const id = String(fd.get("id") ?? "") || null;
  const p = parseForm(productFormSchema, fd, ["collectionIds"]);
  if (!p.ok) return p.state;
  const r = await saveProduct(id, p.data, admin.id);
  if (!r.ok) return failed(fd, r.error, r.field);
  refreshStore();
  redirect(`/admin/products/${r.id}?done=Saved.`);
}

export async function duplicateProductAction(fd: FormData) {
  const admin = await requireAdmin();
  const r = await duplicateProduct(String(fd.get("id")), admin.id);
  if (r.ok) redirect(`/admin/products/${r.id}?done=${encodeURIComponent("Draft copy created with zero stock. Edit, then publish.")}`);
}

export async function setProductStatusAction(fd: FormData) {
  const admin = await requireAdmin();
  const id = String(fd.get("id"));
  const status = STATUSES.find((s) => s === fd.get("status"));
  if (!status) return;
  const r = await setProductStatus(id, status, admin.id);
  refreshStore();
  redirect(`/admin/products/${id}?${r.ok ? `done=${status === "published" ? "Published." : "Status updated."}` : `error=${encodeURIComponent(r.error)}`}`);
}
