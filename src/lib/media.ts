// Stored image paths are either site paths shipped in public/ ("/stock/p01-1.jpg") or "bucket/key" in Supabase Storage.
// Pages get URLs (mediaUrl); writes store paths (mediaPath), so a database copied between hosts keeps working.
export const MEDIA_BUCKETS = ["product-images", "campaign-images", "lookbook-images", "brand-assets"] as const;
export type MediaBucket = (typeof MEDIA_BUCKETS)[number];

const STORAGE = `${(process.env.NEXT_PUBLIC_SUPABASE_URL ?? "").replace(/\/$/, "")}/storage/v1/object/public/`;
const STORED = new RegExp(`^(${MEDIA_BUCKETS.join("|")})/[A-Za-z0-9_-][A-Za-z0-9._/-]*$`);

export const PLACEHOLDER = "/placeholder/product.svg";
export const mediaUrl = (path: string | null | undefined) => (!path ? PLACEHOLDER : path.startsWith("/") ? path : STORAGE + path);
export const mediaPath = (src: string) => (src.startsWith(STORAGE) ? src.slice(STORAGE.length) : src);

/** A site path or one of our public Storage URLs; nothing else may be saved as an image. */
export function isMediaSrc(src: string) {
  if (src.includes("..")) return false;
  if (src.startsWith("/")) return !src.startsWith("//") && !src.includes("\\");
  return src.startsWith(STORAGE) && STORED.test(mediaPath(src));
}
