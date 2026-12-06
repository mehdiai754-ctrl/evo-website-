"use client";
import { useState } from "react";

// shortcut: browser preview only (object URLs, nothing is uploaded); B3 uploads to Supabase Storage.
export function MediaUpload() {
  const [files, setFiles] = useState<{ src: string; name: string }[]>([]);
  return (
    <section aria-labelledby="upload" className="flex flex-col gap-4 border border-dashed border-ink p-5">
      <h2 id="upload" className="eyebrow">Upload</h2>
      <p className="text-sm text-muted">Demo mode: files are previewed in your browser only and are not saved.</p>
      <label className="eyebrow self-start border border-ink px-4 py-3 hover:bg-ink hover:text-paper">
        Choose images
        <input type="file" accept="image/*" multiple className="sr-only"
          onChange={(e) => setFiles((xs) => [...xs, ...[...(e.target.files ?? [])].map((f) => ({ src: URL.createObjectURL(f), name: f.name }))])} />
      </label>
      {files.length > 0 && (
        <ul className="grid grid-cols-2 gap-4 sm:grid-cols-4 lg:grid-cols-6">
          {files.map((f) => (
            <li key={f.src} className="flex flex-col gap-1 text-xs">
              {/* eslint-disable-next-line @next/next/no-img-element -- local object URL preview */}
              <img src={f.src} alt={f.name} className="aspect-square w-full bg-stone object-cover" />
              <span className="truncate">{f.name}</span>
              <span className="text-muted">Preview — not saved</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
