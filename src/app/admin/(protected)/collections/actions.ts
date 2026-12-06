"use server";
import { redirect } from "next/navigation";
import { collectionFormSchema, lookbookFormSchema } from "@/lib/validation/catalog";
import { getAdminCollection, getAdminLookbook, saveCollection, saveLookbook } from "@/server/data";
import { failed, parseForm, revalidateStore, type FormState } from "../_lib/form";

// Collections and lookbooks share this file: same shape (fields + product picks), same flow. `id` "new" creates.
export async function saveCollectionAction(_: FormState, fd: FormData): Promise<FormState> {
  const id = String(fd.get("id"));
  const p = parseForm(collectionFormSchema, fd, ["productIds"]);
  if (!p.ok) return p.state;
  const old = await getAdminCollection(id);
  const r = await saveCollection(id === "new" ? null : id, p.data);
  if (!r.ok) return failed(fd, r.error, r.field);
  revalidateStore(old && `/collections/${old.slug}`, `/collections/${p.data.slug}`);
  redirect(`/admin/collections/${r.id}?done=Saved.`);
}

export async function saveLookbookAction(_: FormState, fd: FormData): Promise<FormState> {
  const id = String(fd.get("id"));
  const p = parseForm(lookbookFormSchema, fd, ["productIds"]);
  if (!p.ok) return p.state;
  const old = await getAdminLookbook(id);
  const r = await saveLookbook(id === "new" ? null : id, p.data);
  if (!r.ok) return failed(fd, r.error, r.field);
  revalidateStore("/lookbook", old && `/lookbook/${old.slug}`, `/lookbook/${p.data.slug}`);
  redirect(`/admin/lookbook/${r.id}?done=Saved.`);
}
