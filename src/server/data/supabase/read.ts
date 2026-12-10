// Supabase rows -> the data-layer types in ../types. Uncached: the storefront wraps these in "use cache" (storefront.ts),
// the admin and checkout call them directly.
import "server-only";
import { and, asc, desc, eq, inArray, ne, sql, type SQL } from "drizzle-orm";
import { db } from "@/server/db";
import * as t from "@/server/db/schema";
import { mediaUrl } from "@/lib/media";
import { parseFitChart } from "@/lib/fit/chart";
import type { Collection, Governorate, HomepageSection, Lookbook, Order, Product, PromoCode, ShippingZone, Status, StoreSettings } from "../types";

export type Db = typeof db;
export type Tx = Parameters<Parameters<Db["transaction"]>[0]>[0];
export type Q = Db | Tx;

export const iso = (s: string | null | undefined) => (s ? new Date(s).toISOString() : "");
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
/** Untrusted ids (cart, URLs) must be UUIDs before they reach a uuid column, or Postgres throws. */
export const uuids = (ids: string[]) => ids.filter((x) => UUID.test(x));
export const isUuid = (id: string) => UUID.test(id);

type GuideTable = { columns: string[]; rows: string[][] };

/** Products with variants, images, category and size guide. `ids` limits the load; shortcut: loads whole rows in JS, fine for hundreds of products; move filters to SQL past that. */
export async function readProducts(opts: { published?: boolean; ids?: string[] } = {}, q: Q = db): Promise<Product[]> {
  const where = and(opts.published ? eq(t.products.status, "published") : undefined, opts.ids ? inArray(t.products.id, uuids(opts.ids)) : undefined);
  if (opts.ids && !uuids(opts.ids).length) return [];
  const ps = await q.select().from(t.products).where(where).orderBy(desc(t.products.publishedAt), asc(t.products.name));
  if (!ps.length) return [];
  const ids = ps.map((p) => p.id);
  const [vs, ims, cats, guides] = await Promise.all([
    q.select().from(t.productVariants).where(inArray(t.productVariants.productId, ids)).orderBy(asc(t.productVariants.position)),
    q.select().from(t.productImages).where(inArray(t.productImages.productId, ids)).orderBy(asc(t.productImages.position)),
    q.select({ productId: t.productCategories.productId, name: t.categories.name }).from(t.productCategories)
      .innerJoin(t.categories, eq(t.categories.id, t.productCategories.categoryId)).where(inArray(t.productCategories.productId, ids)),
    q.select().from(t.sizeGuides),
  ]);
  return ps.map((p) => {
    const g = guides.find((x) => x.id === p.sizeGuideId);
    const images = ims.filter((i) => i.productId === p.id)
      .map((i) => ({ src: mediaUrl(i.storagePath), alt: i.alt, colorName: i.colorName, width: i.width ?? 1200, height: i.height ?? 1500 }));
    return {
      id: p.id, slug: p.slug, name: p.name, category: cats.find((c) => c.productId === p.id)?.name ?? "",
      description: p.description, fabric: p.fabric, care: p.care, specs: p.specs as Product["specs"],
      priceMillimes: p.priceMillimes, salePriceMillimes: p.salePriceMillimes, status: p.status, publishedAt: iso(p.publishedAt ?? p.createdAt),
      sizeGuide: g ? { name: g.name, ...(g.table as GuideTable), notes: g.notes, fitChart: parseFitChart(g.fitChart) } : null,
      // The storefront assumes images[0] exists.
      images: images.length ? images : [{ src: mediaUrl(null), alt: p.name, colorName: null, width: 1200, height: 1500 }],
      variants: vs.filter((v) => v.productId === p.id).map((v) => ({
        id: v.id, sku: v.sku, colorName: v.colorName, colorHex: v.colorHex, size: v.size, stockOnHand: v.stockOnHand, lowStockThreshold: v.lowStockThreshold, active: v.active,
      })),
      seoTitle: p.seoTitle ?? "", seoDescription: p.seoDescription ?? "",
    };
  });
}

export async function readCollections(published: boolean, q: Q = db): Promise<Collection[]> {
  const [cs, links] = await Promise.all([
    q.select().from(t.collections).where(published ? eq(t.collections.status, "published") : undefined).orderBy(asc(t.collections.position), asc(t.collections.name)),
    q.select().from(t.collectionProducts).orderBy(asc(t.collectionProducts.position)),
  ]);
  return cs.map((c) => ({
    id: c.id, slug: c.slug, name: c.name, description: c.description, image: mediaUrl(c.imagePath), status: c.status as Status,
    productIds: links.filter((l) => l.collectionId === c.id).map((l) => l.productId),
  }));
}

export async function readLookbooks(published: boolean, q: Q = db): Promise<Lookbook[]> {
  const [ls, ims, links] = await Promise.all([
    q.select().from(t.lookbooks).where(published ? eq(t.lookbooks.status, "published") : undefined).orderBy(asc(t.lookbooks.position)),
    q.select().from(t.lookbookImages).orderBy(asc(t.lookbookImages.position)),
    q.select().from(t.lookbookProducts).orderBy(asc(t.lookbookProducts.position)),
  ]);
  return ls.map((l) => ({
    id: l.id, kind: l.kind, slug: l.slug, title: l.title, intro: l.intro, body: l.body, cover: mediaUrl(l.coverPath), status: l.status,
    publishedAt: iso(l.publishedAt ?? l.createdAt),
    images: ims.filter((i) => i.lookbookId === l.id).map((i) => ({ src: mediaUrl(i.storagePath), alt: i.alt, caption: i.caption })),
    productIds: links.filter((x) => x.lookbookId === l.id).map((x) => x.productId),
  }));
}

export async function readSections(visibleOnly: boolean, q: Q = db): Promise<HomepageSection[]> {
  const rows = await q.select().from(t.homepageSections).where(visibleOnly ? eq(t.homepageSections.visible, true) : undefined).orderBy(asc(t.homepageSections.position));
  return rows.map((s) => ({ id: s.id, type: s.type, visible: s.visible, content: s.content }) as HomepageSection);
}

export async function readGovernorates(q: Q = db): Promise<Governorate[]> {
  return q.select({ id: t.governorates.id, name: t.governorates.name, zoneId: t.governorates.zoneId }).from(t.governorates).orderBy(asc(t.governorates.name));
}

/** One shipping method ("standard") in Phase 2's first release: a zone's rate is its standard rate. */
export async function readShippingZones(q: Q = db): Promise<ShippingZone[]> {
  const rows = await q.select({ z: t.shippingZones, r: t.shippingRates }).from(t.shippingZones)
    .innerJoin(t.shippingRates, eq(t.shippingRates.zoneId, t.shippingZones.id))
    .innerJoin(t.shippingMethods, and(eq(t.shippingMethods.id, t.shippingRates.methodId), eq(t.shippingMethods.code, "standard")))
    .orderBy(asc(t.shippingZones.position));
  return rows.map(({ z, r }) => ({ id: z.id, name: z.name, rateMillimes: r.rateMillimes, freeThresholdMillimes: r.freeThresholdMillimes, etaText: r.etaText }));
}

export const toPromo = (c: typeof t.coupons.$inferSelect): PromoCode => ({
  id: c.id, code: c.code, description: c.description, type: c.type, value: c.value, startsAt: iso(c.startsAt), endsAt: c.endsAt ? iso(c.endsAt) : null,
  minSubtotalMillimes: c.minSubtotalMillimes, maxDiscountMillimes: c.maxDiscountMillimes, usageLimit: c.usageLimit, perCustomerLimit: c.perCustomerLimit,
  eligibility: c.eligibility, active: c.active, usesCount: c.usesCount,
});

export async function readOrder(where: SQL | undefined, q: Q = db): Promise<Order | null> {
  return (await readOrders(where, q, 1))[0] ?? null;
}

/** Newest first, with items. shortcut: loads every matching order into JS (dashboard, analytics); move to SQL aggregates past ~10k orders. */
export async function readOrders(where: SQL | undefined, q: Q = db, limit?: number): Promise<Order[]> {
  const base = q.select().from(t.orders).where(where).orderBy(desc(t.orders.placedAt));
  const os = await (limit ? base.limit(limit) : base);
  if (!os.length) return [];
  const items = await q.select().from(t.orderItems).where(inArray(t.orderItems.orderId, os.map((o) => o.id))).orderBy(asc(t.orderItems.id));
  return os.map((o) => ({
    id: o.id, reference: o.reference, fulfilmentStatus: o.fulfilmentStatus, paymentStatus: o.paymentStatus, paymentMethod: o.paymentMethod,
    customerName: o.customerName, phone: o.phone, email: o.email, governorateId: o.governorateId, city: o.city, addressLine: o.addressLine,
    items: items.filter((it) => it.orderId === o.id).map((it) => ({
      variantId: it.variantId ?? "", productId: it.productId ?? "", productName: it.productName, sku: it.sku, colorName: it.colorName, size: it.size,
      image: mediaUrl(it.imagePath), unitPriceMillimes: it.unitPriceMillimes, quantity: it.quantity, lineTotalMillimes: it.lineTotalMillimes,
    })),
    subtotalMillimes: o.subtotalMillimes, discountMillimes: o.discountMillimes, shippingMillimes: o.shippingMillimes, totalMillimes: o.totalMillimes,
    couponCode: o.couponCode, deliveryNotes: o.deliveryNotes, placedAt: iso(o.placedAt),
  }));
}

/** Units sold per product, cancelled orders excluded. */
export async function readUnitsSold(q: Q = db) {
  const rows = await q.select({ productId: t.orderItems.productId, qty: sql<number>`sum(${t.orderItems.quantity})::int` }).from(t.orderItems)
    .innerJoin(t.orders, eq(t.orders.id, t.orderItems.orderId)).where(ne(t.orders.fulfilmentStatus, "cancelled")).groupBy(t.orderItems.productId);
  return new Map(rows.map((r) => [r.productId ?? "", r.qty]));
}

// store_settings keys (PLAN.md §7) <-> the StoreSettings shape the forms use.
const KEYS = { store: "store", metaPixel: "analytics.meta", ga4: "analytics.ga4" } as const;
export const settingsKey = (k: keyof StoreSettings) => KEYS[k];

export async function readSettings(q: Q = db): Promise<StoreSettings> {
  const rows = new Map((await q.select().from(t.storeSettings)).map((r) => [r.key, r.value as Record<string, unknown>]));
  const get = <T,>(k: string, fallback: T) => ({ ...fallback, ...(rows.get(k) as Partial<T> | undefined) });
  const announcement = get("announcement", { text: "", enabled: false });
  return {
    store: { ...get(KEYS.store, { name: "EVO", email: "", phone: "", instagram: "", address: "" }), announcement: announcement.enabled ? announcement.text : "" },
    metaPixel: get(KEYS.metaPixel, { enabled: false, pixelId: "" }),
    ga4: get(KEYS.ga4, { enabled: false, measurementId: "" }),
  };
}
