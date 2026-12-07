// Storefront reads. One cached snapshot per tag: admin saves call updateTag(STORE_TAG) and the next request reads fresh rows.
// shortcut: one coarse tag for the whole storefront (tiny catalogue, rare edits); split per entity if edits get frequent.
import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { filterProducts } from "../filter";
import type { Product, ProductFilter } from "../types";
import { readCollections, readGovernorates, readLookbooks, readProducts, readSections, readSettings, readShippingZones, readUnitsSold } from "./read";
import { STORE_TAG } from "./tags";

async function snapshot() {
  "use cache";
  cacheTag(STORE_TAG);
  cacheLife("hours"); // stock badges from new orders show within the hour even without a tag refresh
  const [products, collections, lookbooks, sections, governorates, zones, sold] = await Promise.all([
    readProducts({ published: true }), readCollections(true), readLookbooks(true), readSections(true), readGovernorates(), readShippingZones(), readUnitsSold(),
  ]);
  return { products, collections, lookbooks, sections, governorates, zones, sold: Object.fromEntries(sold) };
}

export async function listProducts(f: ProductFilter = {}): Promise<Product[]> {
  const s = await snapshot();
  return filterProducts(s.products, f, s.collections.find((c) => c.slug === f.collection)?.productIds);
}
export const getProductBySlug = async (slug: string) => (await snapshot()).products.find((p) => p.slug === slug) ?? null;
export async function getProductsByIds(ids: string[]) {
  const { products } = await snapshot();
  return ids.map((id) => products.find((p) => p.id === id)).filter((p): p is Product => !!p);
}
export async function listBestSellers(limit = 8) {
  const { products, sold } = await snapshot();
  return [...products].sort((a, b) => (sold[b.id] ?? 0) - (sold[a.id] ?? 0)).slice(0, limit);
}
export const listCollections = async () => (await snapshot()).collections;
export const getCollectionBySlug = async (slug: string) => (await snapshot()).collections.find((c) => c.slug === slug) ?? null;
export const listLookbooks = async () => (await snapshot()).lookbooks;
export const getLookbookBySlug = async (slug: string) => (await snapshot()).lookbooks.find((l) => l.slug === slug) ?? null;
export const getHomepageSections = async () => (await snapshot()).sections;
export const listGovernorates = async () => (await snapshot()).governorates;
export const listShippingZones = async () => (await snapshot()).zones;
export async function getShippingZoneForGovernorate(governorateId: string) {
  const s = await snapshot();
  const g = s.governorates.find((x) => x.id === governorateId);
  return g ? s.zones.find((z) => z.id === g.zoneId) ?? null : null;
}

/** Pixel / GA4 IDs for the storefront layout: null when off. Admin saves refresh the store tag. */
export async function getTrackingConfig() {
  "use cache";
  cacheTag(STORE_TAG);
  const { metaPixel, ga4 } = await readSettings();
  return { metaPixel: metaPixel.enabled && metaPixel.pixelId ? metaPixel.pixelId : null, ga4: ga4.enabled && ga4.measurementId ? ga4.measurementId : null };
}
