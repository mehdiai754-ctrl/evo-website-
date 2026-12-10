// Admin catalogue, inventory, content and settings against Supabase. Callers run requireAdmin() first and pass its id as `actorId`.
// Writes go over DATABASE_URL (bypasses RLS), each in one transaction with its audit log.
import "server-only";
import { and, asc, desc, eq, ilike, inArray, ne, notInArray, or, sql } from "drizzle-orm";
import { db } from "@/server/db";
import * as t from "@/server/db/schema";
import { mediaPath } from "@/lib/media";
import { slugify, type CollectionInput, type LookbookInput, type ProductInput } from "@/lib/validation/catalog";
import type { Millimes } from "@/lib/money";
import { audit } from "@/server/services/audit";
import type { HomepageSection, InventoryMovement, MovementReason, Status, StoreSettings } from "../types";
import { isUuid, iso, readCollections, readLookbooks, readProducts, readSections, readSettings, settingsKey, uuids, type Tx } from "./read";
import { moveStock } from "./stock";
import { parseFitChart, type FitChart } from "@/lib/fit/chart";

export type Saved = { ok: true; id: string } | { ok: false; error: string; field?: string };
const missing = (what: string): Saved => ({ ok: false, error: `${what} not found.` });
class Abort extends Error { constructor(public saved: Saved) { super(saved.ok ? "" : saved.error); } }
/** Runs `fn` in a transaction; `fail()` inside it rolls back and returns the message. */
async function txn(fn: (tx: Tx, fail: (s: Saved) => never) => Promise<Saved>): Promise<Saved> {
  try {
    return await db.transaction((tx) => fn(tx, (s) => { throw new Abort(s); }));
  } catch (e) {
    if (e instanceof Abort) return e.saved;
    throw e;
  }
}
const now = () => new Date().toISOString();

// ---- Products

export async function listAdminProducts(f: { q?: string; status?: Status } = {}) {
  const q = f.q?.toLowerCase();
  return (await readProducts()).filter((p) => (!f.status || p.status === f.status)
    && (!q || p.name.toLowerCase().includes(q) || p.variants.some((v) => v.sku.toLowerCase().includes(q))));
}
export const getAdminProduct = async (id: string) => (isUuid(id) ? (await readProducts({ ids: [id] }))[0] ?? null : null);
export const listCategories = async () => (await db.select({ name: t.categories.name }).from(t.categories).orderBy(asc(t.categories.position), asc(t.categories.name))).map((c) => c.name);
export const collectionIdsFor = async (productId: string) => (isUuid(productId)
  ? (await db.select({ id: t.collectionProducts.collectionId }).from(t.collectionProducts).where(eq(t.collectionProducts.productId, productId))).map((r) => r.id)
  : []);

async function setCategory(tx: Tx, productId: string, name: string) {
  await tx.insert(t.categories).values({ slug: slugify(name), name }).onConflictDoNothing();
  const [cat] = await tx.select({ id: t.categories.id }).from(t.categories).where(eq(t.categories.slug, slugify(name)));
  await tx.delete(t.productCategories).where(eq(t.productCategories.productId, productId));
  await tx.insert(t.productCategories).values({ productId, categoryId: cat.id });
}

/** Puts the product in exactly `collectionIds` (unknown ids dropped), appending it to collections it joins. */
async function setCollections(tx: Tx, productId: string, collectionIds: string[]) {
  const wanted = (await tx.select({ id: t.collections.id }).from(t.collections).where(inArray(t.collections.id, uuids(collectionIds)))).map((c) => c.id);
  await tx.delete(t.collectionProducts).where(and(eq(t.collectionProducts.productId, productId), wanted.length ? notInArray(t.collectionProducts.collectionId, wanted) : undefined));
  for (const collectionId of wanted) {
    await tx.insert(t.collectionProducts).values({
      collectionId, productId,
      position: sql`(select coalesce(max(position) + 1, 0) from public.collection_products where collection_id = ${collectionId})`,
    }).onConflictDoNothing();
  }
}

/** Create (id null) or update. Stock edits on the form are written to the ledger: corrections for existing variants, restocks for new ones. */
export async function saveProduct(id: string | null, input: ProductInput, actorId: string): Promise<Saved> {
  if (id && !isUuid(id)) return missing("Product");
  return txn(async (tx, fail) => {
    const [existing] = id ? await tx.select().from(t.products).where(eq(t.products.id, id)).for("update") : [];
    if (id && !existing) fail(missing("Product"));
    const notMine = (col: typeof t.products.id | typeof t.productVariants.productId) => (id ? ne(col, id) : undefined);
    const [slugClash] = await tx.select({ id: t.products.id }).from(t.products).where(and(eq(t.products.slug, input.slug), notMine(t.products.id))).limit(1);
    if (slugClash) fail({ ok: false, error: "Another product uses this URL slug.", field: "slug" });
    const [skuClash] = await tx.select({ sku: t.productVariants.sku }).from(t.productVariants)
      .where(and(inArray(t.productVariants.sku, input.variants.map((v) => v.sku)), notMine(t.productVariants.productId))).limit(1);
    if (skuClash) fail({ ok: false, error: `SKU ${skuClash.sku} is used by another product.`, field: "variants" });

    const own = id ? await tx.select().from(t.productVariants).where(eq(t.productVariants.productId, id)) : [];
    const removed = own.filter((v) => !input.variants.some((x) => x.id === v.id));
    if (removed.length) {
      const [sold] = await tx.select({ sku: t.orderItems.sku }).from(t.orderItems).where(inArray(t.orderItems.variantId, removed.map((v) => v.id))).limit(1);
      if (sold) fail({ ok: false, error: `${sold.sku} has orders and cannot be removed. Turn it off instead.`, field: "variants" });
    }

    const fields = {
      slug: input.slug, name: input.name, description: input.description, fabric: input.fabric, care: input.care,
      priceMillimes: input.priceMillimes, salePriceMillimes: input.salePriceMillimes, status: input.status,
      seoTitle: input.seoTitle || null, seoDescription: input.seoDescription || null,
      publishedAt: input.status === "published" && existing?.status !== "published" ? now() : existing?.publishedAt ?? null,
    };
    const productId = existing
      ? (await tx.update(t.products).set(fields).where(eq(t.products.id, existing.id)).returning({ id: t.products.id }))[0].id
      : (await tx.insert(t.products).values(fields).returning({ id: t.products.id }))[0].id;
    await setCategory(tx, productId, input.category);

    if (removed.length) await tx.delete(t.productVariants).where(inArray(t.productVariants.id, removed.map((v) => v.id)));
    for (const [position, v] of input.variants.entries()) {
      const cols = { sku: v.sku, colorName: v.colorName, colorHex: v.colorHex, size: v.size, position, lowStockThreshold: v.lowStockThreshold, active: v.active };
      const mine = own.find((x) => x.id === v.id);
      const variantId = mine
        ? (await tx.update(t.productVariants).set(cols).where(eq(t.productVariants.id, mine.id)).returning({ id: t.productVariants.id }))[0].id
        : (await tx.insert(t.productVariants).values({ ...cols, productId, stockOnHand: 0 }).returning({ id: t.productVariants.id }))[0].id;
      const moved = await moveStock(tx, { variantId, delta: v.stockOnHand - (mine ? v.stockLoaded ?? mine.stockOnHand : 0), reason: mine ? "correction" : "restock", note: "Product form", actorId });
      if (!moved.ok) fail({ ok: false, error: moved.error, field: "variants" });
    }

    await tx.delete(t.productImages).where(eq(t.productImages.productId, productId));
    if (input.images.length) {
      await tx.insert(t.productImages).values(input.images.map((im, position) => ({ productId, storagePath: mediaPath(im.src), alt: im.alt, colorName: im.colorName, position })));
    }
    await setCollections(tx, productId, input.collectionIds);
    await audit({ actorId, action: existing ? "product.update" : "product.create", entityType: "product", entityId: productId, before: existing ?? null, after: input }, tx);
    return { ok: true, id: productId };
  });
}

/** Draft copy with "-copy" slug and SKUs, zero stock, same category, images and collections. */
export async function duplicateProduct(id: string, actorId: string): Promise<Saved> {
  const p = await getAdminProduct(id);
  if (!p) return missing("Product");
  const taken = new Set((await db.select({ slug: t.products.slug }).from(t.products).where(ilike(t.products.slug, `${p.slug}-copy%`))).map((r) => r.slug));
  let n = 1;
  const suffix = () => (n === 1 ? "-copy" : `-copy${n}`);
  while (taken.has(p.slug + suffix())) n++;
  const tag = suffix().toUpperCase();
  // Read before the transaction: with max 1 connection, a `db` query inside it waits forever for the connection the transaction holds.
  const collectionIds = await collectionIdsFor(id);
  return txn(async (tx) => {
    const [{ id: copyId }] = await tx.execute<{ id: string }>(sql`insert into public.products
      (slug, name, description, fabric, care, specs, shipping_note, price_millimes, sale_price_millimes, status, size_guide_id, seo_title, seo_description)
      select ${p.slug + suffix()}, ${`${p.name} (copy)`}, description, fabric, care, specs, shipping_note, price_millimes, sale_price_millimes, 'draft',
        size_guide_id, seo_title, seo_description from public.products where id = ${id} returning id`);
    await setCategory(tx, copyId, p.category);
    if (p.variants.length) {
      await tx.insert(t.productVariants).values(p.variants.map((v, position) => ({
        productId: copyId, sku: (v.sku + tag).slice(0, 40), colorName: v.colorName, colorHex: v.colorHex, size: v.size, position,
        stockOnHand: 0, lowStockThreshold: v.lowStockThreshold, active: v.active,
      })));
    }
    await tx.execute(sql`insert into public.product_images (product_id, storage_path, alt, color_name, position, width, height)
      select ${copyId}, storage_path, alt, color_name, position, width, height from public.product_images where product_id = ${id}`);
    await setCollections(tx, copyId, collectionIds);
    await audit({ actorId, action: "product.duplicate", entityType: "product", entityId: copyId, before: { from: id } }, tx);
    return { ok: true, id: copyId };
  });
}

export async function setProductStatus(id: string, status: Status, actorId: string): Promise<Saved> {
  const p = await getAdminProduct(id);
  if (!p) return missing("Product");
  if (status === "published" && !p.variants.some((v) => v.active)) return { ok: false, error: "Add an active variant before publishing." };
  return txn(async (tx) => {
    await tx.update(t.products).set({ status, publishedAt: status === "published" && p.status !== "published" ? now() : undefined }).where(eq(t.products.id, id));
    await audit({ actorId, action: "product.status", entityType: "product", entityId: id, before: { status: p.status }, after: { status } }, tx);
    return { ok: true, id };
  });
}

// ---- Inventory

export async function listInventory(q?: string) {
  const s = q?.toLowerCase();
  return (await readProducts()).flatMap((p) => p.variants.map((v) => ({ product: p, variant: v })))
    .filter(({ product, variant }) => !s || product.name.toLowerCase().includes(s) || variant.sku.toLowerCase().includes(s));
}

export async function listMovements(f: { q?: string; limit?: number } = {}): Promise<(InventoryMovement & { productName: string })[]> {
  const m = t.inventoryMovements, v = t.productVariants, p = t.products;
  const like = f.q && `%${f.q.replace(/[\\%_]/g, (c) => `\\${c}`)}%`;
  const rows = await db.select({ m, sku: v.sku, productId: v.productId, productName: p.name }).from(m)
    .innerJoin(v, eq(v.id, m.variantId)).innerJoin(p, eq(p.id, v.productId))
    .where(like ? or(ilike(v.sku, like), ilike(p.name, like)) : undefined)
    .orderBy(desc(m.createdAt)).limit(f.limit ?? 50);
  return rows.map((r) => ({
    id: r.m.id, variantId: r.m.variantId, productId: r.productId, sku: r.sku, delta: r.m.delta, stockAfter: r.m.stockAfter,
    reason: r.m.reason as MovementReason, orderId: r.m.orderId, note: r.m.note, at: iso(r.m.createdAt), productName: r.productName,
  }));
}

export async function adjustStock(input: { variantId: string; delta: number; reason: "restock" | "adjustment" | "return" | "correction"; note: string }, actorId: string) {
  if (!isUuid(input.variantId)) return { ok: false as const, error: "Variant not found." };
  try {
    return await db.transaction(async (tx) => {
      const r = await moveStock(tx, { ...input, actorId });
      if (!r.ok) throw new Abort({ ok: false, error: r.error });
      await audit({ actorId, action: "stock.adjust", entityType: "product_variant", entityId: input.variantId, after: { ...input, stockAfter: r.stockAfter } }, tx);
      return r;
    });
  } catch (e) {
    if (e instanceof Abort) return { ok: false as const, error: e.message };
    throw e;
  }
}

// ---- Collections and lookbooks (same shape: fields + an ordered product list)

export const listAdminCollections = async () => readCollections(false);
export const getAdminCollection = async (id: string) => (await readCollections(false)).find((c) => c.id === id) ?? null;

async function knownProducts(tx: Tx, ids: string[]) {
  const known = new Set((await tx.select({ id: t.products.id }).from(t.products).where(inArray(t.products.id, uuids(ids)))).map((r) => r.id));
  return [...new Set(ids)].filter((x) => known.has(x));
}

export async function saveCollection(id: string | null, input: CollectionInput, actorId: string): Promise<Saved> {
  if (id && !isUuid(id)) return missing("Collection");
  return txn(async (tx, fail) => {
    const [clash] = await tx.select({ id: t.collections.id }).from(t.collections).where(and(eq(t.collections.slug, input.slug), id ? ne(t.collections.id, id) : undefined)).limit(1);
    if (clash) fail({ ok: false, error: "Another collection uses this URL slug.", field: "slug" });
    const fields = { name: input.name, slug: input.slug, description: input.description, status: input.status };
    const [row] = id
      ? await tx.update(t.collections).set(fields).where(eq(t.collections.id, id)).returning({ id: t.collections.id })
      : await tx.insert(t.collections).values({ ...fields, position: sql`(select coalesce(max(position) + 1, 0) from public.collections)` }).returning({ id: t.collections.id });
    if (!row) fail(missing("Collection"));
    await tx.delete(t.collectionProducts).where(eq(t.collectionProducts.collectionId, row.id));
    const productIds = await knownProducts(tx, input.productIds);
    if (productIds.length) await tx.insert(t.collectionProducts).values(productIds.map((productId, position) => ({ collectionId: row.id, productId, position })));
    await audit({ actorId, action: id ? "collection.update" : "collection.create", entityType: "collection", entityId: row.id, after: input }, tx);
    return { ok: true, id: row.id };
  });
}

export const listAdminLookbooks = async () => (await readLookbooks(false)).sort((a, b) => b.publishedAt.localeCompare(a.publishedAt));
export const getAdminLookbook = async (id: string) => (await readLookbooks(false)).find((l) => l.id === id) ?? null;

export async function saveLookbook(id: string | null, input: LookbookInput, actorId: string): Promise<Saved> {
  if (id && !isUuid(id)) return missing("Lookbook");
  return txn(async (tx, fail) => {
    const [clash] = await tx.select({ id: t.lookbooks.id }).from(t.lookbooks).where(and(eq(t.lookbooks.slug, input.slug), id ? ne(t.lookbooks.id, id) : undefined)).limit(1);
    if (clash) fail({ ok: false, error: "Another lookbook uses this URL slug.", field: "slug" });
    const [old] = id ? await tx.select({ status: t.lookbooks.status }).from(t.lookbooks).where(eq(t.lookbooks.id, id)) : [];
    if (id && !old) fail(missing("Lookbook"));
    const fields = {
      title: input.title, slug: input.slug, kind: input.kind, intro: input.intro, body: input.body, status: input.status,
      ...(input.status === "published" && old?.status !== "published" ? { publishedAt: now() } : {}),
    };
    const [row] = id
      ? await tx.update(t.lookbooks).set(fields).where(eq(t.lookbooks.id, id)).returning({ id: t.lookbooks.id })
      : await tx.insert(t.lookbooks).values({ ...fields, publishedAt: now() }).returning({ id: t.lookbooks.id });
    await tx.delete(t.lookbookProducts).where(eq(t.lookbookProducts.lookbookId, row.id));
    const productIds = await knownProducts(tx, input.productIds);
    if (productIds.length) await tx.insert(t.lookbookProducts).values(productIds.map((productId, position) => ({ lookbookId: row.id, productId, position })));
    await audit({ actorId, action: id ? "lookbook.update" : "lookbook.create", entityType: "lookbook", entityId: row.id, after: input }, tx);
    return { ok: true, id: row.id };
  });
}

// ---- Homepage sections (order and visibility drive the storefront homepage)

export const listAdminSections = async () => readSections(false);

export async function moveSection(id: string, dir: -1 | 1, actorId: string) {
  await txn(async (tx) => {
    const xs = await tx.select({ id: t.homepageSections.id }).from(t.homepageSections).orderBy(asc(t.homepageSections.position)).for("update");
    const i = xs.findIndex((s) => s.id === id), j = i + dir;
    if (i < 0 || j < 0 || j >= xs.length) return { ok: true, id };
    [xs[i], xs[j]] = [xs[j], xs[i]];
    // Rewrite every position: seeded or hand-edited rows may share one.
    for (const [position, s] of xs.entries()) await tx.update(t.homepageSections).set({ position }).where(eq(t.homepageSections.id, s.id));
    await audit({ actorId, action: "homepage.move", entityType: "homepage_section", entityId: id, after: { dir } }, tx);
    return { ok: true, id };
  });
}

export async function setSectionVisible(id: string, visible: boolean, actorId: string) {
  if (!isUuid(id)) return;
  await txn(async (tx) => {
    await tx.update(t.homepageSections).set({ visible }).where(eq(t.homepageSections.id, id));
    await audit({ actorId, action: "homepage.visibility", entityType: "homepage_section", entityId: id, after: { visible } }, tx);
    return { ok: true, id };
  });
}

/** `content` is already validated against the section type's schema by the action. */
export async function updateSectionContent(id: string, content: Record<string, unknown>, actorId: string): Promise<Saved> {
  if (!isUuid(id)) return missing("Section");
  return txn(async (tx, fail) => {
    const [row] = await tx.select().from(t.homepageSections).where(eq(t.homepageSections.id, id)).for("update");
    if (!row) fail(missing("Section"));
    const s = { type: row.type, content: row.content } as HomepageSection;
    let next: Record<string, unknown>;
    if (s.type === "hero") {
      const { ctaLabel, ctaHref, ...rest } = content as { ctaLabel: string; ctaHref: string };
      next = { ...s.content, ...rest, cta: { label: ctaLabel, href: ctaHref } };
    } else {
      if (s.type === "lookbook_preview" && !(await tx.select({ id: t.lookbooks.id }).from(t.lookbooks).where(eq(t.lookbooks.slug, String(content.lookbookSlug)))).length)
        fail({ ok: false, error: "No lookbook has that slug.", field: "lookbookSlug" });
      next = { ...s.content, ...content };
    }
    await tx.update(t.homepageSections).set({ content: next }).where(eq(t.homepageSections.id, id));
    await audit({ actorId, action: "homepage.update", entityType: "homepage_section", entityId: id, before: row.content, after: next }, tx);
    return { ok: true, id };
  });
}

// ---- Settings (owner-only: the actions call requireAdmin("owner"))

export const getSettings = async () => readSettings();

export async function saveSettings<K extends keyof StoreSettings>(key: K, value: StoreSettings[K], actorId: string) {
  const rows: { key: string; value: unknown }[] = [];
  if (key === "store") {
    const { announcement, ...store } = value as StoreSettings["store"];
    rows.push({ key: "store", value: store }, { key: "announcement", value: { text: announcement, enabled: announcement !== "" } });
  } else rows.push({ key: settingsKey(key), value });
  await txn(async (tx) => {
    for (const r of rows) {
      await tx.insert(t.storeSettings).values(r).onConflictDoUpdate({ target: t.storeSettings.key, set: { value: r.value } });
    }
    await audit({ actorId, action: "settings.update", entityType: "store_settings", after: { key, value } }, tx);
    return { ok: true, id: key };
  });
}

export async function updateShippingZone(input: { id: string; rate: Millimes; freeThreshold: Millimes | null; etaText: string }, actorId: string): Promise<Saved> {
  if (!isUuid(input.id)) return missing("Zone");
  return txn(async (tx, fail) => {
    const updated = await tx.update(t.shippingRates).set({ rateMillimes: input.rate, freeThresholdMillimes: input.freeThreshold, etaText: input.etaText })
      .where(and(eq(t.shippingRates.zoneId, input.id), sql`${t.shippingRates.methodId} = (select id from public.shipping_methods where code = 'standard')`))
      .returning({ id: t.shippingRates.id });
    if (!updated.length) fail(missing("Zone"));
    await audit({ actorId, action: "shipping.update", entityType: "shipping_zone", entityId: input.id, after: input }, tx);
    return { ok: true, id: input.id };
  });
}

// ---- Size guides: fit charts for Find my size (B9)

export interface AdminSizeGuide { id: string; name: string; notes: string; fitChart: FitChart | null; hasInvalidChart: boolean; sizes: string[]; productCount: number }

/** Each guide with the sizes its products sell (active variants, in variant order): the rows a fit chart must cover. */
export async function listSizeGuides(): Promise<AdminSizeGuide[]> {
  const [guides, sold] = await Promise.all([
    db.select().from(t.sizeGuides).orderBy(asc(t.sizeGuides.name)),
    db.select({ guideId: t.products.sizeGuideId, productId: t.products.id, size: t.productVariants.size }).from(t.products)
      .innerJoin(t.productVariants, and(eq(t.productVariants.productId, t.products.id), eq(t.productVariants.active, true)))
      .orderBy(asc(t.products.id), asc(t.productVariants.position)),
  ]);
  return guides.map((g) => {
    const mine = sold.filter((r) => r.guideId === g.id);
    const fitChart = parseFitChart(g.fitChart);
    const tableSizes = ((g.table as { rows?: string[][] }).rows ?? []).map((r) => r[0]).filter(Boolean);
    return {
      id: g.id, name: g.name, notes: g.notes, fitChart, hasInvalidChart: g.fitChart != null && !fitChart,
      sizes: mine.length ? [...new Set(mine.map((r) => r.size))] : fitChart?.sizes.map((s) => s.size) ?? tableSizes,
      productCount: new Set(mine.map((r) => r.productId)).size,
    };
  });
}

export const getSizeGuide = async (id: string) => (isUuid(id) ? (await listSizeGuides()).find((g) => g.id === id) ?? null : null);

/** null removes the chart (hides Find my size for the guide's products). The caller validates with fitChartSchema. */
export async function saveFitChart(id: string, chart: FitChart | null, actorId: string): Promise<Saved> {
  if (!isUuid(id)) return missing("Size guide");
  return txn(async (tx, fail) => {
    const [before] = await tx.select({ fitChart: t.sizeGuides.fitChart }).from(t.sizeGuides).where(eq(t.sizeGuides.id, id)).limit(1);
    if (!before) fail(missing("Size guide"));
    await tx.update(t.sizeGuides).set({ fitChart: chart }).where(eq(t.sizeGuides.id, id));
    await audit({ actorId, action: "size_guide.fit_chart", entityType: "size_guide", entityId: id, before: before.fitChart, after: chart }, tx);
    return { ok: true, id };
  });
}
