"use client";
import { useState, useTransition } from "react";
import { deleteMediaAction, replaceMediaAction, uploadMediaAction } from "@/app/admin/(protected)/media/actions";
import { Notice } from "@/components/admin/ui";
import { MEDIA_BUCKETS } from "@/lib/media";

const ACCEPT = "image/jpeg,image/png,image/webp,image/avif";
const FOLDER_LABEL: Record<(typeof MEDIA_BUCKETS)[number], string> = {
  "product-images": "Products", "campaign-images": "Campaigns", "lookbook-images": "Lookbooks", "brand-assets": "Brand",
};

export function MediaUpload() {
  const [bucket, setBucket] = useState<string>(MEDIA_BUCKETS[0]);
  const [pending, start] = useTransition();
  const [message, setMessage] = useState<{ tone: "info" | "error"; text: string } | null>(null);

  const upload = (files: File[]) => start(async () => {
    const errors: string[] = [];
    for (const f of files) {
      const fd = new FormData();
      fd.set("file", f);
      fd.set("bucket", bucket);
      const r = await uploadMediaAction(fd).catch(() => ({ ok: false as const, error: `${f.name}: upload failed.` }));
      if (!r.ok) errors.push(r.error);
    }
    setMessage(errors.length ? { tone: "error", text: errors.join(" ") } : { tone: "info", text: `Uploaded ${files.length}.` });
  });

  return (
    <section aria-labelledby="upload" className="flex flex-col gap-4 border border-dashed border-ink p-5">
      <h2 id="upload" className="eyebrow">Upload</h2>
      <p className="text-sm text-muted">JPEG, PNG, WebP or AVIF, up to 10 MB each.</p>
      <div className="flex flex-wrap items-end gap-4">
        <label className="flex flex-col gap-1 text-sm">
          Folder
          <select value={bucket} onChange={(e) => setBucket(e.target.value)} className="min-h-11 border border-line px-3">
            {MEDIA_BUCKETS.map((b) => <option key={b} value={b}>{FOLDER_LABEL[b]}</option>)}
          </select>
        </label>
        <label className="eyebrow border border-ink px-4 py-3 hover:bg-ink hover:text-paper has-disabled:opacity-50">
          {pending ? "Uploading…" : "Choose images"}
          <input type="file" accept={ACCEPT} multiple className="sr-only" disabled={pending}
            onChange={(e) => { upload([...(e.target.files ?? [])]); e.target.value = ""; }} />
        </label>
      </div>
      {message && <Notice tone={message.tone}>{message.text}</Notice>}
    </section>
  );
}

/** Replace keeps every use (products, lookbooks…) pointing at the new file; delete is refused while the image is in use. */
export function MediaAssetActions({ id, inUse }: { id: string; inUse: boolean }) {
  const [pending, start] = useTransition();
  const [error, setError] = useState("");
  const run = (fn: () => Promise<{ ok: boolean; error?: string }>) => start(async () => {
    const r = await fn().catch(() => ({ ok: false, error: "Something went wrong." }));
    setError(r.ok ? "" : r.error ?? "");
  });
  return (
    <div className="flex flex-col gap-2">
      <div className="flex gap-3 text-xs">
        <label className="eyebrow cursor-pointer underline-offset-4 hover:underline has-disabled:opacity-50">
          Replace
          <input type="file" accept={ACCEPT} className="sr-only" disabled={pending} onChange={(e) => {
            const f = e.target.files?.[0];
            e.target.value = "";
            if (!f) return;
            const fd = new FormData();
            fd.set("id", id);
            fd.set("file", f);
            run(() => replaceMediaAction(fd));
          }} />
        </label>
        <button type="button" className="eyebrow text-accent underline-offset-4 hover:underline disabled:opacity-50" disabled={pending || inUse}
          title={inUse ? "In use: remove it where it is used first." : undefined}
          onClick={() => { const fd = new FormData(); fd.set("id", id); run(() => deleteMediaAction(fd)); }}>
          Delete
        </button>
      </div>
      {error && <p role="alert" className="text-xs text-accent">{error}</p>}
    </div>
  );
}
