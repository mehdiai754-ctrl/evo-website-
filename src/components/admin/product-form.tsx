"use client";
import { useActionState, useState, type DragEvent } from "react";
import { saveProductAction } from "@/app/admin/(protected)/products/actions";
import { uploadMediaAction } from "@/app/admin/(protected)/media/actions";
import type { FormState } from "@/app/admin/(protected)/_lib/form";
import { FitChartFields } from "@/components/admin/fit-chart-fields";
import { Notice } from "@/components/admin/ui";
import { Button } from "@/components/ui/button";
import { Input, Select, Textarea } from "@/components/ui/field";
import { draftFromInputs, type FitDraft, type FitInputs } from "@/lib/fit/chart";
import type { Product, Variant } from "@/server/data/types";

type Img = { src: string; alt: string; colorName: string | null };
type Row = Omit<Variant, "id"> & { id: string; stockLoaded?: number };
const toInputs = (d: FitDraft | null | undefined): FitInputs => ({
  category: d?.category ?? "tee", fit: d?.fit ?? "regular", stretch: d?.stretch ?? "none",
  cells: Object.fromEntries(d?.sizes.flatMap((s) => Object.entries(s.measures).map(([m, v]) => [`${s.size}:${m}`, String(v)])) ?? []),
});
const blank: Row = { id: "", sku: "", colorName: "", colorHex: "#0A0A0A", size: "", stockOnHand: 0, lowStockThreshold: 3, active: true };

/** Create (no product) or edit. Variants and images are edited in state and sent as JSON; the server re-validates everything. */
export function ProductForm({ product, categories, collections, collectionIds = [] }: {
  product?: Product; categories: string[]; collections: { id: string; name: string }[]; collectionIds?: string[];
}) {
  const [state, action, pending] = useActionState<FormState, FormData>(saveProductAction, null);
  const [variants, setVariants] = useState<Row[]>(product?.variants.map((v) => ({ ...v, stockLoaded: v.stockOnHand })) ?? [{ ...blank }]);
  const [fit, setFit] = useState<FitInputs>(() => toInputs(product?.fitChart));
  const [images, setImages] = useState<Img[]>(product?.images.map(({ src, alt, colorName }) => ({ src, alt, colorName })) ?? []);
  const [dragged, setDragged] = useState<number | null>(null);
  const [uploading, setUploading] = useState(0);
  const [uploadError, setUploadError] = useState("");
  const e = state?.fieldErrors ?? {};
  const sent = state?.values;
  const v = (name: string, fallback: string | number | null | undefined) => sent?.[name]?.[0] ?? String(fallback ?? "");
  const tnd = (m: number | null | undefined) => (m == null ? "" : String(m / 1000));
  const chosen = new Set(sent ? sent.collectionIds ?? [] : collectionIds);

  // Every size on the form, off variants too, so turning one off keeps its measurements.
  const sizes = [...new Set(variants.map((r) => r.size.trim()).filter(Boolean))];
  const setVariant = (i: number, patch: Partial<Row>) => setVariants((xs) => xs.map((x, k) => (k === i ? { ...x, ...patch } : x)));
  const move = (from: number, to: number) => setImages((xs) => {
    if (to < 0 || to >= xs.length || from === to) return xs;
    const next = [...xs];
    next.splice(to, 0, next.splice(from, 1)[0]);
    return next;
  });
  const onDrop = (to: number) => (ev: DragEvent) => { ev.preventDefault(); if (dragged !== null) move(dragged, to); setDragged(null); };
  // Each file goes to Storage at once (one action per file); the product links it on Save.
  const addFiles = async (files: File[]) => {
    setUploadError("");
    setUploading((n) => n + files.length);
    for (const f of files) {
      const fd = new FormData();
      fd.set("file", f);
      fd.set("bucket", "product-images");
      const r = await uploadMediaAction(fd).catch(() => ({ ok: false as const, error: `${f.name}: upload failed.` }));
      if (r.ok) setImages((xs) => [...xs, { src: r.src, alt: f.name.replace(/\.[^.]+$/, ""), colorName: null }]);
      else setUploadError(r.error);
      setUploading((n) => n - 1);
    }
  };

  return (
    <form action={action} noValidate className="flex max-w-5xl flex-col gap-10">
      {product && <input type="hidden" name="id" value={product.id} />}
      <input type="hidden" name="variants" value={JSON.stringify(variants)} />
      <input type="hidden" name="images" value={JSON.stringify(images)} />
      <input type="hidden" name="fitChart" value={JSON.stringify(draftFromInputs(fit, sizes))} />
      {state?.error && <Notice tone="error">{state.error}</Notice>}

      <section aria-labelledby="pf-details" className="grid gap-5 sm:grid-cols-2">
        <h2 id="pf-details" className="eyebrow sm:col-span-2">Details</h2>
        <Input label="Name" name="name" defaultValue={v("name", product?.name)} required maxLength={120} error={e.name} />
        <Input label="URL slug" name="slug" defaultValue={v("slug", product?.slug)} maxLength={80} error={e.slug} hint="Empty = made from the name." />
        <Input label="Category" name="category" list="pf-categories" defaultValue={v("category", product?.category)} required error={e.category} hint="Pick one or type a new one." />
        <datalist id="pf-categories">{categories.map((c) => <option key={c} value={c} />)}</datalist>
        <Select label="Status" name="status" defaultValue={v("status", product?.status ?? "draft")} error={e.status}>
          <option value="draft">Draft (hidden)</option>
          <option value="published">Published</option>
          <option value="archived">Archived (hidden)</option>
        </Select>
        <div className="sm:col-span-2"><Textarea label="Description" name="description" defaultValue={v("description", product?.description)} required maxLength={4000} error={e.description} /></div>
        <Input label="Fabric" name="fabric" defaultValue={v("fabric", product?.fabric)} maxLength={300} error={e.fabric} />
        <Input label="Care" name="care" defaultValue={v("care", product?.care)} maxLength={300} error={e.care} />
      </section>

      <section aria-labelledby="pf-price" className="grid gap-5 sm:grid-cols-2">
        <h2 id="pf-price" className="eyebrow sm:col-span-2">Price</h2>
        <Input label="Price (TND)" name="price" type="number" inputMode="decimal" step="0.001" min="0" defaultValue={v("price", tnd(product?.priceMillimes))} required error={e.price} hint="VAT included." />
        <Input label="Sale price (TND, optional)" name="salePrice" type="number" inputMode="decimal" step="0.001" min="0" defaultValue={v("salePrice", tnd(product?.salePriceMillimes))} error={e.salePrice} />
      </section>

      <section aria-labelledby="pf-variants" className="flex flex-col gap-4">
        <h2 id="pf-variants" className="eyebrow">Variants, SKUs and stock</h2>
        {e.variants && <Notice tone="error">{e.variants}</Notice>}
        <p className="text-sm text-muted">Stock changes made here are written to the inventory ledger as corrections.</p>
        <div className="overflow-x-auto border border-line">
          <table className="w-full min-w-[56rem] text-left text-sm">
            <caption className="sr-only">Variants</caption>
            <thead className="bg-stone">
              <tr>{["SKU", "Colour", "Hex", "Size", "Stock", "Low at", "On", ""].map((h) => <th key={h} scope="col" className="eyebrow px-2 py-3">{h}</th>)}</tr>
            </thead>
            <tbody>
              {variants.map((r, i) => {
                const cell = "min-h-10 w-full border border-line bg-paper px-2";
                const label = `variant ${i + 1}`;
                return (
                  <tr key={i} className="border-t border-line">
                    <td className="p-2"><input aria-label={`SKU, ${label}`} className={cell} value={r.sku} onChange={(ev) => setVariant(i, { sku: ev.target.value.toUpperCase() })} /></td>
                    <td className="p-2"><input aria-label={`Colour, ${label}`} className={cell} value={r.colorName} onChange={(ev) => setVariant(i, { colorName: ev.target.value })} /></td>
                    <td className="p-2"><input aria-label={`Colour swatch, ${label}`} type="color" className="h-10 w-12 border border-line" value={r.colorHex} onChange={(ev) => setVariant(i, { colorHex: ev.target.value.toUpperCase() })} /></td>
                    <td className="p-2"><input aria-label={`Size, ${label}`} className={cell} value={r.size} onChange={(ev) => setVariant(i, { size: ev.target.value })} /></td>
                    <td className="p-2"><input aria-label={`Stock, ${label}`} type="number" min="0" step="1" className={`${cell} w-20`} value={r.stockOnHand} onChange={(ev) => setVariant(i, { stockOnHand: Number(ev.target.value) })} /></td>
                    <td className="p-2"><input aria-label={`Low-stock alert, ${label}`} type="number" min="0" step="1" className={`${cell} w-16`} value={r.lowStockThreshold} onChange={(ev) => setVariant(i, { lowStockThreshold: Number(ev.target.value) })} /></td>
                    <td className="p-2 text-center"><input aria-label={`Active, ${label}`} type="checkbox" className="size-5 accent-ink" checked={r.active} onChange={(ev) => setVariant(i, { active: ev.target.checked })} /></td>
                    <td className="p-2"><button type="button" className="eyebrow text-muted underline underline-offset-4 hover:text-accent" aria-label={`Remove ${label}`} onClick={() => setVariants((xs) => xs.filter((_, k) => k !== i))}>Remove</button></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <Button variant="outline" className="self-start" onClick={() => setVariants((xs) => [...xs, { ...blank, colorName: xs.at(-1)?.colorName ?? "", colorHex: xs.at(-1)?.colorHex ?? blank.colorHex }])}>Add variant</Button>
      </section>

      <section aria-labelledby="pf-fit" className="flex flex-col gap-4">
        <h2 id="pf-fit" className="eyebrow">Fit chart (Find my size)</h2>
        <p className="text-sm text-muted">Garment measurements in cm for every size. Find my size shows on the product only when every size is filled in.</p>
        <FitChartFields sizes={sizes} value={fit} onChange={setFit} error={e.fitChart} />
      </section>

      <section aria-labelledby="pf-images" className="flex flex-col gap-4">
        <h2 id="pf-images" className="eyebrow">Images</h2>
        <p className="text-sm text-muted">Drag to reorder (or use the arrows). The first image is the main one. New images are uploaded straight away and show on the product after Save.</p>
        <ol className="grid grid-cols-2 gap-4 sm:grid-cols-4">
          {images.map((img, i) => (
            <li key={`${img.src}-${i}`} draggable onDragStart={() => setDragged(i)} onDragOver={(ev) => ev.preventDefault()} onDrop={onDrop(i)}
              className={`flex cursor-grab flex-col gap-2 border p-2 ${dragged === i ? "border-ink opacity-50" : "border-line"}`}>
              {/* eslint-disable-next-line @next/next/no-img-element -- admin thumbnails, no optimisation needed */}
              <img src={img.src} alt={img.alt} className="aspect-[4/5] w-full bg-stone object-cover" />
              <input aria-label={`Alt text, image ${i + 1}`} className="min-h-9 border border-line px-2 text-xs" value={img.alt}
                onChange={(ev) => setImages((xs) => xs.map((x, k) => (k === i ? { ...x, alt: ev.target.value } : x)))} />
              <div className="flex items-center justify-between text-xs">
                <span className="text-muted">{i === 0 ? "Main" : `#${i + 1}`}</span>
                <span className="flex gap-2">
                  <button type="button" aria-label={`Move image ${i + 1} earlier`} disabled={i === 0} onClick={() => move(i, i - 1)} className="px-1 disabled:opacity-30">←</button>
                  <button type="button" aria-label={`Move image ${i + 1} later`} disabled={i === images.length - 1} onClick={() => move(i, i + 1)} className="px-1 disabled:opacity-30">→</button>
                  <button type="button" aria-label={`Remove image ${i + 1}`} onClick={() => setImages((xs) => xs.filter((_, k) => k !== i))} className="px-1 hover:text-accent">✕</button>
                </span>
              </div>
            </li>
          ))}
        </ol>
        <label className="eyebrow self-start border border-ink px-4 py-3 hover:bg-ink hover:text-paper">
          Add images
          <input type="file" accept="image/jpeg,image/png,image/webp,image/avif" multiple className="sr-only" disabled={uploading > 0}
            onChange={(ev) => { void addFiles([...(ev.target.files ?? [])]); ev.target.value = ""; }} />
        </label>
        <p role="status" className="text-sm text-muted">{uploading > 0 ? `Uploading ${uploading}…` : ""}</p>
        {uploadError && <Notice tone="error">{uploadError}</Notice>}
      </section>

      <section aria-labelledby="pf-collections" className="flex flex-col gap-3">
        <h2 id="pf-collections" className="eyebrow">Collections</h2>
        <div className="grid gap-2 sm:grid-cols-3">
          {collections.map((c) => (
            <label key={c.id} className="flex items-center gap-3 text-sm">
              <input type="checkbox" name="collectionIds" value={c.id} defaultChecked={chosen.has(c.id)} className="size-4 accent-ink" />
              {c.name}
            </label>
          ))}
        </div>
      </section>

      <section aria-labelledby="pf-seo" className="grid gap-5 sm:grid-cols-2">
        <h2 id="pf-seo" className="eyebrow sm:col-span-2">SEO</h2>
        <Input label="SEO title (optional)" name="seoTitle" defaultValue={v("seoTitle", product?.seoTitle)} maxLength={70} error={e.seoTitle} hint="Up to 70 characters. Empty = product name." />
        <Input label="Meta description (optional)" name="seoDescription" defaultValue={v("seoDescription", product?.seoDescription)} maxLength={160} error={e.seoDescription} hint="Up to 160 characters. Empty = description." />
      </section>

      <Button type="submit" disabled={pending || uploading > 0} className="self-start">{pending ? "Saving…" : product ? "Save product" : "Create product"}</Button>
    </form>
  );
}
