"use server";
import { requireAdmin } from "@/server/auth/require-admin";
import { redirect } from "next/navigation";
import { collectionFormSchema, lookbookFormSchema } from "@/lib/validation/catalog";
import { saveCollection, saveLookbook } from "@/server/data";
import { failed, parseForm, refreshStore, type FormState } from "../_lib/form";

// Collections and lookbooks share this file: same shape (fields + product picks), same flow. `id` "new" creates.
export async function saveCollectionAction(_: FormState, fd: FormData): Promise<FormState> {
  const admin = await requireAdmin();
  const id = String(fd.get("id"));
  const p = parseForm(collectionFormSchema, fd, ["productIds"]);
  if (!p.ok) return p.state;
  const r = await saveCollection(id === "new" ? null : id, p.data, admin.id);
  if (!r.ok) return failed(fd, r.error, r.field);
  refreshStore();
  redirect(`/admin/collections/${r.id}?done=Saved.`);
}

export async function saveLookbookAction(_: FormState, fd: FormData): Promise<FormState> {
  const admin = await requireAdmin();
  const id = String(fd.get("id"));
  const p = parseForm(lookbookFormSchema, fd, ["productIds"]);
  if (!p.ok) return p.state;
  const r = await saveLookbook(id === "new" ? null : id, p.data, admin.id);
  if (!r.ok) return failed(fd, r.error, r.field);
  refreshStore();
  redirect(`/admin/lookbook/${r.id}?done=Saved.`);
}
