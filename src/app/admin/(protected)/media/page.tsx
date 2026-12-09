import type { Metadata } from "next";
import Image from "next/image";
import { connection } from "next/server";
import { Suspense } from "react";
import { MediaAssetActions, MediaUpload } from "@/components/admin/media-upload";
import { AdminHeader } from "@/components/admin/ui";
import { listMedia } from "@/server/data";
import { requireAdmin } from "@/server/auth/require-admin";

export const metadata: Metadata = { title: "Media" };

export default function MediaPage() {
  return (
    <>
      <AdminHeader eyebrow="Content" title="Media" />
      <MediaUpload />
      <Suspense fallback={<p className="text-sm text-muted">Loading…</p>}>
        <Library />
      </Suspense>
    </>
  );
}

async function Library() {
  await requireAdmin(); // the layout gate does not stop this segment rendering
  await connection();
  const media = await listMedia();
  return (
    <section aria-labelledby="library" className="flex flex-col gap-4">
      <h2 id="library" className="eyebrow">Library ({media.length})</h2>
      <ul className="grid grid-cols-2 gap-5 sm:grid-cols-3 lg:grid-cols-4">
        {media.map((m) => (
          <li key={m.src} className="flex flex-col gap-2 border border-line p-3 text-sm">
            {m.asset?.mime.startsWith("video/")
              ? <video src={m.src} muted controls preload="metadata" className="aspect-square w-full bg-stone object-contain" />
              : <Image src={m.src} alt="" width={400} height={400} className="aspect-square w-full bg-stone object-contain" />}
            <p className="truncate font-mono text-xs" title={m.src}>{m.asset ? m.src.split("/").slice(-3).join("/") : m.src}</p>
            <p className="text-muted">
              {m.uses ? `Used ${m.uses}×` : "Not used"}
              {m.asset ? ` · ${(m.asset.sizeBytes / 1024 / 1024).toFixed(1)} MB` : " · built-in"}
            </p>
            {m.uses > 0 && (
              <details className="text-xs">
                <summary className="cursor-pointer">Where</summary>
                <ul className="mt-2 flex max-h-40 flex-col gap-1 overflow-y-auto text-muted">{m.where.map((w) => <li key={w}>{w}</li>)}</ul>
              </details>
            )}
            {m.asset && <MediaAssetActions id={m.asset.id} inUse={m.uses > 0} />}
          </li>
        ))}
      </ul>
    </section>
  );
}
