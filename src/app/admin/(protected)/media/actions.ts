"use server";
import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/server/auth/require-admin";
import { MEDIA_BUCKETS, type MediaBucket } from "@/lib/media";
import { deleteMedia, replaceMedia, uploadMedia } from "@/server/data";
import { refreshStore } from "../_lib/form";

export type UploadResult = { ok: true; src: string } | { ok: false; error: string };

/** One file per call (the client loops), so one bad file does not sink the rest. */
export async function uploadMediaAction(fd: FormData): Promise<UploadResult> {
  const admin = await requireAdmin();
  const file = fd.get("file");
  const bucket = MEDIA_BUCKETS.find((b) => b === fd.get("bucket")) ?? ("product-images" satisfies MediaBucket);
  if (!(file instanceof File)) return { ok: false, error: "Choose a file." };
  const r = await uploadMedia(file, bucket, admin.id);
  if (r.ok) revalidatePath("/admin/media");
  return r.ok ? { ok: true, src: r.src } : r;
}

export async function replaceMediaAction(fd: FormData): Promise<UploadResult> {
  const admin = await requireAdmin();
  const file = fd.get("file");
  if (!(file instanceof File)) return { ok: false, error: "Choose a file." };
  const r = await replaceMedia(String(fd.get("id")), file, admin.id);
  if (r.ok) refreshStore(); // every page that showed the old file now points at the new one
  return r.ok ? { ok: true, src: r.src } : r;
}

export async function deleteMediaAction(fd: FormData): Promise<{ ok: true } | { ok: false; error: string }> {
  const admin = await requireAdmin();
  const r = await deleteMedia(String(fd.get("id")), admin.id);
  if (r.ok) revalidatePath("/admin/media");
  return r;
}
