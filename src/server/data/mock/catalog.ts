// Phase 1 admin catalogue, inventory, content and settings (F9). In-memory: changes reset on server restart.
import { randomUUID } from "node:crypto";
import * as db from "./seed";
import { findVariant, movements, moveStock } from "./inventory";
import type { Collection, HomepageSection, InventoryMovement, Lookbook, Product, ShippingZone, Status, StoreSettings } from "../types";
import type { CollectionInput, LookbookInput, ProductInput } from "@/lib/validation/catalog";
import type { Millimes } from "@/lib/money";
import { storeAnalytics } from "@/server/services/reports";

type Saved = { ok: true; id: string } | { ok: false; error: string; field?: string };
const byNewest = <T extends { at: string }>(a: T, b: T) => b.at.localeCompare(a.at);

// ---- Products

export async function listAdminProducts(f: { q?: string; status?: Status } = {}) {
  const q = f.q?.toLowerCase();
  return db.products.filter((p) => (!f.status || p.status === f.status)
    && (!q || p.name.toLowerCase().includes(q) || p.variants.some((v) => v.sku.toLowerCase().includes(q))));
}
export const getAdminProduct = async (id: string) => db.products.find((p) => p.id === id) ?? null;
export const listCategories = async () => [...new Set(db.products.map((p) => p.category))].sort();
export const collectionIdsFor = async (productId: string) => db.collections.filter((c) => c.productIds.includes(productId)).map((c) => c.id);

const variantInOrders = (variantId: string) => db.orders.some((o) => o.items.some((it) => it.variantId === variantId));

/** Create (id null) or update. Stock edits on the form are written to the ledger as corrections. */
export async function saveProduct(id: string | null, input: ProductInput): Promise<Saved> {
  const existing = id ? db.products.find((p) => p.id === id) : undefined;
  if (id && !existing) return { ok: false, error: "Product not found." };
  if (db.products.some((p) => p.slug === input.slug && p.id !== id)) return { ok: false, error: "Another product uses this URL slug.", field: "slug" };
  const ownIds = new Set(existing?.variants.map((v) => v.id));
  const clash = input.variants.find((v) => db.products.some((p) => p.id !== id && p.variants.some((x) => x.sku === v.sku)));
  if (clash) return { ok: false, error: `SKU ${clash.sku} is used by another product.`, field: "variants" };
  const removed = existing?.variants.filter((v) => !input.variants.some((x) => x.id === v.id)) ?? [];
  const sold = removed.find((v) => variantInOrders(v.id));
  if (sold) return { ok: false, error: `${sold.sku} has orders and cannot be removed. Turn it off instead.`, field: "variants" };

  const productId = existing?.id ?? `p-${randomUUID()}`;
  const product: Product = existing ?? {
    id: productId, slug: input.slug, name: input.name, category: input.category, description: "", fabric: "", care: "", specs: [],
    priceMillimes: input.priceMillimes, salePriceMillimes: null, status: "draft", publishedAt: new Date().toISOString(), sizeGuide: null, images: [], variants: [],
  };
  const wasPublished = product.status === "published";
  const { collectionIds, variants, images, ...fields } = input;
  // Wanted stock per variant: existing ones move by the difference, new ones start at 0 then move up (both logged).
  const wanted = variants.map((v) => ({ ...v, id: v.id && ownIds.has(v.id) ? v.id : `${productId}-${randomUUID().slice(0, 8)}` }));
  Object.assign(product, fields, {
    // The storefront assumes images[0] exists; Phase 1 uploads are never saved, so fall back to the placeholder.
    images: (images.length ? images : [{ src: "/placeholder/product.svg", alt: input.name, colorName: null }]).map((i) => ({ ...i, width: 1200, height: 1500 })),
    variants: wanted.map((v) => ({ ...v, stockOnHand: existing?.variants.find((x) => x.id === v.id)?.stockOnHand ?? 0 })),
    publishedAt: !wasPublished && input.status === "published" ? new Date().toISOString() : product.publishedAt,
  });
  if (!existing) db.products.push(product);
  for (const v of wanted) {
    const current = findVariant(v.id)!.variant.stockOnHand;
    moveStock(v.id, v.stockOnHand - current, ownIds.has(v.id) ? "correction" : "restock", "Product form");
  }
  for (const c of db.collections) {
    const has = c.productIds.includes(productId), want = collectionIds.includes(c.id);
    if (want && !has) c.productIds.push(productId);
    if (!want && has) c.productIds = c.productIds.filter((x) => x !== productId);
  }
  return { ok: true, id: productId };
}

/** Draft copy with "-copy" slug and SKUs, zero stock, same collections. */
export async function duplicateProduct(id: string): Promise<Saved> {
  const p = db.products.find((x) => x.id === id);
  if (!p) return { ok: false, error: "Product not found." };
  let n = 1;
  const suffix = () => (n === 1 ? "-copy" : `-copy${n}`);
  while (db.products.some((x) => x.slug === p.slug + suffix())) n++;
  const copyId = `p-${randomUUID()}`;
  const tag = suffix().toUpperCase();
  db.products.push({
    ...structuredClone(p), id: copyId, slug: p.slug + suffix(), name: `${p.name} (copy)`, status: "draft",
    variants: p.variants.map((v) => ({ ...v, id: `${copyId}-${v.id}`, sku: (v.sku + tag).slice(0, 40), stockOnHand: 0 })),
  });
  for (const c of db.collections) if (c.productIds.includes(id)) c.productIds.push(copyId);
  return { ok: true, id: copyId };
}

export async function setProductStatus(id: string, status: Status): Promise<Saved> {
  const p = db.products.find((x) => x.id === id);
  if (!p) return { ok: false, error: "Product not found." };
  if (status === "published" && !p.variants.some((v) => v.active)) return { ok: false, error: "Add an active variant before publishing." };
  if (status === "published" && p.status !== "published") p.publishedAt = new Date().toISOString();
  p.status = status;
  return { ok: true, id };
}

// ---- Inventory

export async function listInventory(q?: string) {
  const s = q?.toLowerCase();
  return db.products.flatMap((p) => p.variants.map((v) => ({ product: p, variant: v })))
    .filter(({ product, variant }) => !s || product.name.toLowerCase().includes(s) || variant.sku.toLowerCase().includes(s));
}

export async function listMovements(f: { q?: string; limit?: number } = {}): Promise<(InventoryMovement & { productName: string })[]> {
  const s = f.q?.toLowerCase();
  return movements
    .map((m) => ({ ...m, productName: db.products.find((p) => p.id === m.productId)?.name ?? "Deleted product" }))
    .filter((m) => !s || m.sku.toLowerCase().includes(s) || m.productName.toLowerCase().includes(s))
    .sort(byNewest).slice(0, f.limit ?? 50);
}

export async function adjustStock(input: { variantId: string; delta: number; reason: "restock" | "adjustment" | "return" | "correction"; note: string }) {
  return moveStock(input.variantId, input.delta, input.reason, input.note);
}

// ---- Collections

export const listAdminCollections = async () => db.collections;
export const getAdminCollection = async (id: string) => db.collections.find((c) => c.id === id) ?? null;

export async function saveCollection(id: string | null, input: CollectionInput): Promise<Saved> {
  if (db.collections.some((c) => c.slug === input.slug && c.id !== id)) return { ok: false, error: "Another collection uses this URL slug.", field: "slug" };
  const known = new Set(db.products.map((p) => p.id));
  const fields = { ...input, productIds: input.productIds.filter((x) => known.has(x)) };
  if (id) {
    const c = db.collections.find((x) => x.id === id);
    if (!c) return { ok: false, error: "Collection not found." };
    Object.assign(c, fields);
    return { ok: true, id };
  }
  const c: Collection = { id: `c-${randomUUID()}`, image: "/placeholder/product.svg", ...fields };
  db.collections.push(c);
  return { ok: true, id: c.id };
}

// ---- Lookbooks

export const listAdminLookbooks = async () => [...db.lookbooks].sort((a, b) => b.publishedAt.localeCompare(a.publishedAt));
export const getAdminLookbook = async (id: string) => db.lookbooks.find((l) => l.id === id) ?? null;

export async function saveLookbook(id: string | null, input: LookbookInput): Promise<Saved> {
  if (db.lookbooks.some((l) => l.slug === input.slug && l.id !== id)) return { ok: false, error: "Another lookbook uses this URL slug.", field: "slug" };
  if (id) {
    const l = db.lookbooks.find((x) => x.id === id);
    if (!l) return { ok: false, error: "Lookbook not found." };
    if (l.status !== "published" && input.status === "published") l.publishedAt = new Date().toISOString();
    Object.assign(l, input);
    return { ok: true, id };
  }
  const l: Lookbook = { id: `l-${randomUUID()}`, cover: "/placeholder/product.svg", images: [], publishedAt: new Date().toISOString(), ...input };
  db.lookbooks.push(l);
  return { ok: true, id: l.id };
}

// ---- Homepage sections (order and visibility drive the storefront homepage)

export const listAdminSections = async () => db.homepageSections;

export async function moveSection(id: string, dir: -1 | 1) {
  const xs = db.homepageSections;
  const i = xs.findIndex((s) => s.id === id), j = i + dir;
  if (i < 0 || j < 0 || j >= xs.length) return;
  [xs[i], xs[j]] = [xs[j], xs[i]];
}

export async function setSectionVisible(id: string, visible: boolean) {
  const s = db.homepageSections.find((x) => x.id === id);
  if (s) s.visible = visible;
}

/** `content` is already validated against the section type's schema by the action. */
export async function updateSectionContent(id: string, content: Record<string, unknown>): Promise<Saved> {
  const s = db.homepageSections.find((x) => x.id === id) as HomepageSection | undefined;
  if (!s) return { ok: false, error: "Section not found." };
  if (s.type === "hero") {
    const { ctaLabel, ctaHref, ...rest } = content as { ctaLabel: string; ctaHref: string; eyebrow: string; title: string };
    Object.assign(s.content, rest, { cta: { label: ctaLabel, href: ctaHref } });
  } else if (s.type === "lookbook_preview" && !db.lookbooks.some((l) => l.slug === content.lookbookSlug)) {
    return { ok: false, error: "No lookbook has that slug.", field: "lookbookSlug" };
  } else Object.assign(s.content, content);
  return { ok: true, id };
}

// ---- Media library: every image the catalogue and content reference, with where it is used.

export async function listMedia() {
  const uses = new Map<string, string[]>();
  const add = (src: string, where: string) => uses.set(src, [...(uses.get(src) ?? []), where]);
  for (const p of db.products) for (const i of p.images) add(i.src, `Product: ${p.name}`);
  for (const c of db.collections) add(c.image, `Collection: ${c.name}`);
  for (const l of db.lookbooks) { add(l.cover, `Lookbook cover: ${l.title}`); for (const i of l.images) add(i.src, `Lookbook: ${l.title}`); }
  for (const s of db.homepageSections) if ("image" in s.content) add(s.content.image, `Homepage: ${s.type}`);
  for (const src of ["/brand/evo-logo-cropped.jpeg", "/brand/evo-logo-original.jpeg"]) add(src, "Brand");
  return [...uses.entries()].map(([src, where]) => ({ src, uses: where.length, where: [...new Set(where)] }));
}

// ---- Settings

const settings: StoreSettings = {
  store: { name: "EVO", email: "hello@evo.tn", phone: "+216 71 000 000", instagram: "@evo.tn", address: "Tunis, Tunisia", announcement: "Free delivery over 250 TND" },
  payments: { codEnabled: true, konnectEnabled: false },
  metaPixel: { enabled: false, pixelId: "" },
  ga4: { enabled: false, measurementId: "" },
};
export const getSettings = async () => settings;
export async function saveSettings<K extends keyof StoreSettings>(key: K, value: StoreSettings[K]) {
  settings[key] = value;
}

export async function updateShippingZone(input: { id: string; rate: Millimes; freeThreshold: Millimes | null; etaText: string }): Promise<Saved> {
  const z: ShippingZone | undefined = db.shippingZones.find((x) => x.id === input.id);
  if (!z) return { ok: false, error: "Zone not found." };
  Object.assign(z, { rateMillimes: input.rate, freeThresholdMillimes: input.freeThreshold, etaText: input.etaText });
  return { ok: true, id: z.id };
}

export async function getStoreAnalytics() {
  return storeAnalytics(db.orders, db.products, (id) => db.governorates.find((g) => g.id === id)?.name ?? id);
}
