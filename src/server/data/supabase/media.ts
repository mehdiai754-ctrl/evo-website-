// Media library on Supabase Storage (PLAN.md §10). Callers run requireAdmin() first; uploads use the secret key, so the checks here are the gate.
import "server-only";
import { randomUUID } from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import { desc, eq, sql } from "drizzle-orm";
import { db } from "@/server/db";
import * as t from "@/server/db/schema";
import { MEDIA_BUCKETS, mediaUrl, type MediaBucket } from "@/lib/media";
import { audit } from "@/server/services/audit";
import { isUuid, readCollections, readLookbooks, readProducts, readSections } from "./read";

const MAX_BYTES = 10 * 1024 * 1024;
const storage = () => createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SECRET_KEY!, { auth: { persistSession: false } }).storage;

/** The file's real type from its first bytes; the browser's claimed type and name are not trusted. SVG is never accepted (it can carry scripts). Videos (hero) are MP4 or WebM. */
export function sniffMedia(b: Uint8Array): { mime: string; ext: string } | null {
  const ascii = (from: number, to: number) => String.fromCharCode(...b.subarray(from, to));
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return { mime: "image/jpeg", ext: "jpg" };
  if (b[0] === 0x89 && ascii(1, 4) === "PNG") return { mime: "image/png", ext: "png" };
  if (ascii(0, 4) === "RIFF" && ascii(8, 12) === "WEBP") return { mime: "image/webp", ext: "webp" };
  if (ascii(4, 8) === "ftyp" && ["avif", "avis"].includes(ascii(8, 12))) return { mime: "image/avif", ext: "avif" };
  if (ascii(4, 8) === "ftyp" && ["isom", "iso2", "iso4", "iso5", "iso6", "mp41", "mp42", "avc1", "M4V ", "dash"].includes(ascii(8, 12))) return { mime: "video/mp4", ext: "mp4" };
  if (b[0] === 0x1a && b[1] === 0x45 && b[2] === 0xdf && b[3] === 0xa3) return { mime: "video/webm", ext: "webm" };
  return null;
}

type Uploaded = { ok: true; id: string; src: string } | { ok: false; error: string };

async function put(file: File, bucket: MediaBucket): Promise<{ ok: true; key: string; mime: string } | { ok: false; error: string }> {
  if (!MEDIA_BUCKETS.includes(bucket)) return { ok: false, error: "Unknown folder." };
  // shortcut: videos share the 10 MB Server Action cap; for longer clips upload straight to Storage with a signed URL.
  if (file.size === 0 || file.size > MAX_BYTES) return { ok: false, error: `${file.name}: files must be under 10 MB.` };
  const bytes = new Uint8Array(await file.arrayBuffer());
  const kind = sniffMedia(bytes);
  if (!kind) return { ok: false, error: `${file.name}: use JPEG, PNG, WebP or AVIF (MP4 or WebM for video).` };
  if (kind.mime.startsWith("video/") && bucket !== "campaign-images") return { ok: false, error: `${file.name}: videos go in the Campaigns folder.` };
  // A new key on every upload: URLs never change content, so browser and image caches stay correct.
  const key = `${new Date().toISOString().slice(0, 7)}/${randomUUID()}.${kind.ext}`;
  const { error } = await storage().from(bucket).upload(key, bytes, { contentType: kind.mime, cacheControl: "31536000", upsert: false });
  if (error) return { ok: false, error: `Upload failed: ${error.message}` };
  return { ok: true, key, mime: kind.mime };
}

export async function uploadMedia(file: File, bucket: MediaBucket, actorId: string): Promise<Uploaded> {
  const r = await put(file, bucket);
  if (!r.ok) return r;
  const [row] = await db.insert(t.mediaAssets).values({ bucket, path: r.key, mime: r.mime, sizeBytes: file.size, alt: "", folder: bucket, uploadedBy: actorId })
    .returning({ id: t.mediaAssets.id });
  await audit({ actorId, action: "media.upload", entityType: "media_asset", entityId: row.id, after: { bucket, path: r.key, name: file.name } });
  return { ok: true, id: row.id, src: mediaUrl(`${bucket}/${r.key}`) };
}

/** How many rows store this image path (every image column: keep in step with replaceMedia). */
async function refCount(path: string) {
  const [r] = await db.execute<{ n: number }>(sql`select
    (select count(*) from public.product_images where storage_path = ${path}) + (select count(*) from public.lookbook_images where storage_path = ${path})
    + (select count(*) from public.lookbooks where cover_path = ${path}) + (select count(*) from public.collections where image_path = ${path}) as n`);
  return Number(r.n);
}

/** New file under a new key; every reference moves to it, then the old object is removed. */
export async function replaceMedia(id: string, file: File, actorId: string): Promise<Uploaded> {
  const [old] = isUuid(id) ? await db.select().from(t.mediaAssets).where(eq(t.mediaAssets.id, id)) : [];
  if (!old) return { ok: false, error: "Image not found." };
  const bucket = old.bucket as MediaBucket;
  const r = await put(file, bucket);
  if (!r.ok) return r;
  const from = `${bucket}/${old.path}`, to = `${bucket}/${r.key}`;
  await db.transaction(async (tx) => {
    await tx.update(t.productImages).set({ storagePath: to }).where(eq(t.productImages.storagePath, from));
    await tx.update(t.lookbookImages).set({ storagePath: to }).where(eq(t.lookbookImages.storagePath, from));
    await tx.update(t.lookbooks).set({ coverPath: to }).where(eq(t.lookbooks.coverPath, from));
    await tx.update(t.collections).set({ imagePath: to }).where(eq(t.collections.imagePath, from));
    await tx.update(t.mediaAssets).set({ path: r.key, mime: r.mime, sizeBytes: file.size }).where(eq(t.mediaAssets.id, id));
    await audit({ actorId, action: "media.replace", entityType: "media_asset", entityId: id, before: { path: old.path }, after: { path: r.key, name: file.name } }, tx);
  });
  await storage().from(bucket).remove([old.path]);
  return { ok: true, id, src: mediaUrl(to) };
}

export async function deleteMedia(id: string, actorId: string): Promise<{ ok: true } | { ok: false; error: string }> {
  const [a] = isUuid(id) ? await db.select().from(t.mediaAssets).where(eq(t.mediaAssets.id, id)) : [];
  if (!a) return { ok: false, error: "Image not found." };
  if (await refCount(`${a.bucket}/${a.path}`)) return { ok: false, error: "This image is in use. Remove it from the product, collection or lookbook first." };
  const { error } = await storage().from(a.bucket).remove([a.path]);
  if (error) return { ok: false, error: `Delete failed: ${error.message}` };
  await db.transaction(async (tx) => {
    await tx.delete(t.mediaAssets).where(eq(t.mediaAssets.id, id));
    await audit({ actorId, action: "media.delete", entityType: "media_asset", entityId: id, before: { bucket: a.bucket, path: a.path } }, tx);
  });
  return { ok: true };
}

export type MediaItem = { src: string; uses: number; where: string[]; asset: { id: string; bucket: string; sizeBytes: number; mime: string } | null };

/** Uploaded assets (newest first) and every other image the catalogue and content reference, with where each is used. */
export async function listMedia(): Promise<MediaItem[]> {
  const [assets, products, collections, lookbooks, sections] = await Promise.all([
    db.select().from(t.mediaAssets).orderBy(desc(t.mediaAssets.createdAt)), readProducts(), readCollections(false), readLookbooks(false), readSections(false),
  ]);
  const uses = new Map<string, string[]>();
  const add = (src: string, where: string) => uses.set(src, [...(uses.get(src) ?? []), where]);
  for (const a of assets) uses.set(mediaUrl(`${a.bucket}/${a.path}`), []);
  for (const p of products) for (const i of p.images) add(i.src, `Product: ${p.name}`);
  for (const c of collections) add(c.image, `Collection: ${c.name}`);
  for (const l of lookbooks) { add(l.cover, `Lookbook cover: ${l.title}`); for (const i of l.images) add(i.src, `Lookbook: ${l.title}`); }
  for (const s of sections) {
    if ("image" in s.content) add(s.content.image, `Homepage: ${s.type}`);
    if (s.type === "hero" && s.content.video) add(s.content.video, "Homepage: hero video");
  }
  for (const src of ["/brand/evo-logo-white-cropped.jpeg", "/brand/evo-logo-cropped.jpeg", "/brand/evo-logo-original.jpeg"]) add(src, "Brand");
  const assetBySrc = new Map(assets.map((a) => [mediaUrl(`${a.bucket}/${a.path}`), { id: a.id, bucket: a.bucket, sizeBytes: a.sizeBytes, mime: a.mime }]));
  return [...uses.entries()].map(([src, where]) => ({ src, uses: where.length, where: [...new Set(where)], asset: assetBySrc.get(src) ?? null }));
}
