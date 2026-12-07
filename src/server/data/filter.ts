// Pure catalogue filtering, shared by the sample-data layer and the Supabase layer.
import type { Product, ProductFilter } from "./types";

export const effectivePrice = (p: Product) => p.salePriceMillimes ?? p.priceMillimes;

/** `collectionProductIds`: the ids in f.collection (ignored when f.collection is unset). */
export function filterProducts(products: Product[], f: ProductFilter, collectionProductIds: string[] = []): Product[] {
  let xs = products;
  if (f.collection) {
    const ids = new Set(collectionProductIds);
    xs = xs.filter((p) => ids.has(p.id));
  }
  if (f.category) xs = xs.filter((p) => p.category.toLowerCase() === f.category!.toLowerCase());
  if (f.q) {
    const q = f.q.toLowerCase();
    xs = xs.filter((p) => p.name.toLowerCase().includes(q) || p.description.toLowerCase().includes(q));
  }
  // Size, colour and stock must all hold on the SAME variant ("Black in M, in stock").
  const color = f.color?.toLowerCase();
  if (f.size || color || f.inStock) {
    xs = xs.filter((p) => p.variants.some((v) =>
      v.active && (!f.size || v.size === f.size) && (!color || v.colorName.toLowerCase() === color) && (!f.inStock || v.stockOnHand > 0)));
  }
  if (f.minMillimes !== undefined) xs = xs.filter((p) => effectivePrice(p) >= f.minMillimes!);
  if (f.maxMillimes !== undefined) xs = xs.filter((p) => effectivePrice(p) <= f.maxMillimes!);
  const sorted = [...xs];
  if (f.sort === "price_asc") sorted.sort((a, b) => effectivePrice(a) - effectivePrice(b));
  else if (f.sort === "price_desc") sorted.sort((a, b) => effectivePrice(b) - effectivePrice(a));
  else if (f.sort === "new") sorted.sort((a, b) => b.publishedAt.localeCompare(a.publishedAt));
  return sorted;
}
