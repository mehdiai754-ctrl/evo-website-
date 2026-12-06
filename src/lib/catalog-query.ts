// URL search params <-> ProductFilter for /shop, /collections/[slug] and /search. Query strings are untrusted: unknown values are dropped.
import { tnd } from "@/lib/money";
import type { ProductFilter } from "@/server/data/types";

export type SearchParams = Record<string, string | string[] | undefined>;

export const PAGE_SIZE = 12;
const MAX_PAGE = 50;

export const SORTS = [
  { value: "", label: "Featured" },
  { value: "new", label: "Newest" },
  { value: "price_asc", label: "Price: low to high" },
  { value: "price_desc", label: "Price: high to low" },
] as const;

// [min, max) in TND; max null = no upper bound.
export const PRICE_RANGES = [
  { value: "0-100", label: "Under 100 TND", min: 0, max: 100 },
  { value: "100-200", label: "100 – 200 TND", min: 100, max: 200 },
  { value: "200-300", label: "200 – 300 TND", min: 200, max: 300 },
  { value: "300-", label: "300 TND and up", min: 300, max: null },
] as const;

/** Every param the filter UI owns; "Clear all" deletes exactly these (q survives on /search). */
export const FILTER_KEYS = ["size", "color", "price", "stock", "sort", "page"] as const;

const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v)?.trim().slice(0, 40) || undefined;

export function parseCatalogQuery(sp: SearchParams): { filter: ProductFilter; page: number } {
  const filter: ProductFilter = {};
  const size = one(sp.size);
  const color = one(sp.color);
  if (size) filter.size = size;
  if (color) filter.color = color;

  const range = PRICE_RANGES.find((r) => r.value === one(sp.price));
  if (range) {
    filter.minMillimes = tnd(range.min);
    if (range.max !== null) filter.maxMillimes = tnd(range.max) - 1;
  }
  if (one(sp.stock) === "1") filter.inStock = true;

  const sort = SORTS.find((s) => s.value && s.value === one(sp.sort));
  if (sort) filter.sort = sort.value as ProductFilter["sort"];

  const n = Number(one(sp.page));
  const page = Number.isInteger(n) ? Math.min(Math.max(n, 1), MAX_PAGE) : 1;
  return { filter, page };
}

export function searchQuery(q: string | string[] | null | undefined): string {
  return ((Array.isArray(q) ? q[0] : q) ?? "").trim().slice(0, 100);
}
