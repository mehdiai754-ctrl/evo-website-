"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useState, type MouseEvent, type ReactNode } from "react";
import type { Product } from "@/server/data/types";
import { track } from "@/lib/analytics";
import { addLine, cart, CART_OPEN } from "@/lib/cart";
import { localStore } from "@/lib/local-store";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/field";
import { Price } from "@/components/ui/misc";
import type { FitChart } from "@/lib/fit/chart";
import { FitFinder } from "./fit/fit-finder";

function Gallery({ images }: { images: Product["images"] }) {
  const [index, setIndex] = useState(0);
  const [zoom, setZoom] = useState<{ x: number; y: number } | null>(null);
  const current = images[Math.min(index, images.length - 1)];

  const at = (e: MouseEvent<HTMLElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    return { x: ((e.clientX - r.left) / r.width) * 100, y: ((e.clientY - r.top) / r.height) * 100 };
  };

  return (
    <div className="flex flex-col gap-3 lg:flex-row-reverse">
      <button
        type="button"
        aria-label={zoom ? "Zoom out" : "Zoom in"}
        aria-pressed={!!zoom}
        onClick={(e) => setZoom(zoom ? null : at(e))}
        onMouseMove={(e) => zoom && setZoom(at(e))}
        onMouseLeave={() => setZoom(null)}
        className={`relative aspect-[4/5] flex-1 overflow-hidden bg-stone ${zoom ? "cursor-zoom-out" : "cursor-zoom-in"}`}
      >
        <Image
          src={current.src}
          alt={current.alt}
          fill
          priority
          sizes="(min-width: 64rem) 50vw, 100vw"
          className="object-cover transition-transform duration-300 motion-reduce:transition-none"
          style={zoom ? { transform: "scale(2)", transformOrigin: `${zoom.x}% ${zoom.y}%` } : undefined}
        />
      </button>
      {images.length > 1 && (
        <ul className="flex gap-2 overflow-x-auto px-gutter lg:w-20 lg:flex-col lg:px-0" aria-label="Product images">
          {images.map((img, i) => (
            <li key={`${img.alt}-${i}`} className="w-16 shrink-0 lg:w-full">
              <button
                type="button"
                aria-label={`Show image ${i + 1}: ${img.alt}`}
                aria-current={i === index || undefined}
                onClick={() => { setIndex(i); setZoom(null); }}
                className={`relative block aspect-[4/5] w-full bg-stone ${i === index ? "outline outline-1 outline-ink" : "opacity-60 hover:opacity-100"}`}
              >
                <Image src={img.src} alt="" fill sizes="80px" className="object-cover" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/** `fitChart` is set only when the product's chart covers every size sold (chartForProduct): otherwise there is no Find my size. */
export function ProductDetail({ product, sizeGuide, fitChart, children }: { product: Product; sizeGuide: ReactNode; fitChart: FitChart | null; children: ReactNode }) {
  const variants = product.variants.filter((v) => v.active);
  const colors = [...new Map(variants.map((v) => [v.colorName, v.colorHex]))];
  const sizes = [...new Set(variants.map((v) => v.size))];
  const firstAvailable = variants.find((v) => v.stockOnHand > 0) ?? variants[0];

  const [color, setColor] = useState(firstAvailable?.colorName);
  const [size, setSize] = useState<string | null>(sizes.length === 1 ? firstAvailable?.size : null);
  const [quantity, setQuantity] = useState(1);
  const [message, setMessage] = useState("");
  const lines = cart.use();

  const variant = variants.find((v) => v.colorName === color && v.size === size);
  const inCart = lines.find((l) => l.variantId === variant?.id)?.quantity ?? 0;
  const available = variant ? Math.max(variant.stockOnHand - inCart, 0) : 0;
  const colorSoldOut = (c: string) => !variants.some((v) => v.colorName === c && v.stockOnHand > 0);
  const sizeStock = (s: string) => variants.find((v) => v.colorName === color && v.size === s)?.stockOnHand ?? 0;
  const images = product.images.filter((i) => i.colorName === color || i.colorName === null);

  const status = !variant
    ? colorSoldOut(color ?? "") ? "Sold out in this colour" : "Select a size"
    : variant.stockOnHand === 0 ? "Sold out"
    : available === 0 ? "All available stock is in your bag"
    : variant.stockOnHand <= variant.lowStockThreshold ? `Only ${variant.stockOnHand} left`
    : "In stock";

  function add() {
    if (!variant) return;
    const next = addLine(cart.read(), {
      variantId: variant.id, slug: product.slug, name: product.name, colorName: variant.colorName, size: variant.size,
      image: images[0]?.src ?? product.images[0].src, unitPriceMillimes: product.salePriceMillimes ?? product.priceMillimes,
      quantity, maxQuantity: variant.stockOnHand,
    });
    if (!next) return setMessage("This size is sold out.");
    cart.write(next);
    track({ name: "add_to_cart", items: [{ id: product.id, name: product.name, variant: `${variant.colorName} / ${variant.size}`, category: product.category, priceMillimes: product.salePriceMillimes ?? product.priceMillimes, quantity }] });
    setQuantity(1);
    const added = `Added to bag: ${product.name}, ${variant.colorName}, ${variant.size}.`;
    setMessage(added);
    window.dispatchEvent(new CustomEvent(CART_OPEN, { detail: added }));
  }

  return (
    <div className="grid gap-8 lg:grid-cols-[1.4fr_1fr] lg:gap-12 lg:px-10">
      <Gallery key={color} images={images.length ? images : product.images} />
      <div className="flex flex-col gap-6 px-gutter lg:sticky lg:top-24 lg:self-start lg:px-0">
        <div>
          <p className="eyebrow text-muted">{product.category}</p>
          <h1 className="display mt-2 text-5xl lg:text-6xl">{product.name}</h1>
          <Price millimes={product.priceMillimes} saleMillimes={product.salePriceMillimes} className="mt-3" />
        </div>

        <fieldset>
          <legend className="eyebrow mb-3">
            Colour: <span className="text-muted">{color}</span>
          </legend>
          <div className="flex flex-wrap gap-3">
            {colors.map(([name, hex]) => (
              <button
                key={name}
                type="button"
                aria-pressed={name === color}
                aria-label={`${name}${colorSoldOut(name) ? " (sold out)" : ""}`}
                title={name}
                onClick={() => { setColor(name); setMessage(""); setQuantity(1); }}
                className={`relative size-9 rounded-full border border-line ring-offset-2 ${name === color ? "ring-1 ring-ink" : ""} ${colorSoldOut(name) ? "opacity-40" : ""}`}
                style={{ background: hex }}
              />
            ))}
          </div>
        </fieldset>

        {/* The legend sits beside the size-guide button, so the group is named explicitly. */}
        <fieldset aria-label="Size">
          <div className="mb-3 flex items-baseline justify-between">
            <legend className="eyebrow">Size</legend>
            {sizeGuide}
          </div>
          <div className="flex flex-wrap gap-2">
            {sizes.map((s) => {
              const out = sizeStock(s) === 0;
              return (
                <button
                  key={s}
                  type="button"
                  disabled={out}
                  aria-pressed={s === size}
                  aria-label={`${s}${out ? " (sold out)" : ""}`}
                  onClick={() => { setSize(s); setMessage(""); setQuantity(1); }}
                  className={`eyebrow min-h-12 min-w-12 border px-3 disabled:cursor-not-allowed disabled:text-muted disabled:line-through ${s === size ? "border-ink bg-ink text-paper" : "border-line hover:border-ink"}`}
                >
                  {s}
                </button>
              );
            })}
          </div>
        </fieldset>

        {fitChart && <FitFinder chart={fitChart} onPick={(s) => { setSize(s); setMessage(""); setQuantity(1); }} />}

        <p className={`text-sm ${variant && available > 0 ? "text-ink/80" : "text-muted"}`} data-testid="stock-status">
          {status}
        </p>

        <div className="flex gap-3">
          <div className="w-28">
            <Select label="Quantity" value={Math.min(quantity, Math.max(available, 1))} disabled={available === 0} onChange={(e) => setQuantity(Number(e.target.value))}>
              {Array.from({ length: Math.min(Math.max(available, 1), 10) }, (_, i) => (
                <option key={i + 1} value={i + 1}>{i + 1}</option>
              ))}
            </Select>
          </div>
          <Button className="mt-auto flex-1" disabled={available === 0} onClick={add}>
            {variant && variant.stockOnHand === 0 ? "Sold out" : "Add to bag"}
          </Button>
        </div>
        <p role="status" className="min-h-5 text-sm">
          {message}
          {message.startsWith("Added") && (
            <> <Link href="/cart" className="underline underline-offset-4">View bag</Link></>
          )}
        </p>

        {children}
      </div>
    </div>
  );
}

type Recent = { slug: string; name: string; image: string; alt: string; priceMillimes: number; salePriceMillimes: number | null };
const recent = localStore<Recent>("evo.recent");

export function RecentlyViewed({ product }: { product: Product }) {
  const items = recent.use().filter((r) => r.slug !== product.slug);

  useEffect(() => {
    const { slug, name, priceMillimes, salePriceMillimes, images } = product;
    const entry = { slug, name, image: images[0].src, alt: images[0].alt, priceMillimes, salePriceMillimes };
    recent.write([entry, ...recent.read().filter((r) => r.slug !== slug)].slice(0, 9));
  }, [product]);

  if (!items.length) return null;
  return (
    <section aria-labelledby="recent-title" className="px-gutter py-section lg:px-10">
      <h2 id="recent-title" className="display mb-6 text-4xl">Recently viewed</h2>
      <ul className="grid grid-cols-2 gap-x-gutter gap-y-8 lg:grid-cols-4 lg:gap-x-6">
        {items.slice(0, 4).map((r) => (
          <li key={r.slug}>
            <Link href={`/products/${r.slug}`} className="block">
              <div className="relative aspect-[4/5] bg-stone">
                <Image src={r.image} alt={r.alt} fill sizes="(min-width: 64rem) 25vw, 50vw" className="object-cover" />
              </div>
              <h3 className="mt-3 text-sm font-medium">{r.name}</h3>
              <Price millimes={r.priceMillimes} saleMillimes={r.salePriceMillimes} className="text-sm text-ink/80" />
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
