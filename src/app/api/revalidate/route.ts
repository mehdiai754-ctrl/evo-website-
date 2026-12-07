// Refreshes the storefront cache after changes made outside the admin (SQL editor, scripts, e2e cleanup).
// POST with header `x-revalidate-secret: $REVALIDATE_SECRET`. Disabled when the variable is unset.
import { createHash, timingSafeEqual } from "node:crypto";
import { revalidateTag } from "next/cache";
import { STORE_TAG } from "@/server/data";

const digest = (s: string) => createHash("sha256").update(s).digest();

export async function POST(req: Request) {
  const secret = process.env.REVALIDATE_SECRET;
  const given = req.headers.get("x-revalidate-secret") ?? "";
  if (!secret || !timingSafeEqual(digest(given), digest(secret))) return new Response("Forbidden", { status: 403 });
  revalidateTag(STORE_TAG, { expire: 0 });
  return Response.json({ revalidated: STORE_TAG });
}
