import { describe, expect, it } from "vitest";
import { PRICE_RANGES, SORTS, parseCatalogQuery, searchQuery } from "@/lib/catalog-query";
import { effectivePrice, listProducts } from "@/server/data/mock";
import * as seed from "@/server/data/mock/seed";

describe("parseCatalogQuery", () => {
  it("parses known params", () => {
    expect(parseCatalogQuery({ size: "M", color: "black", price: "100-200", stock: "1", sort: "price_asc", page: "2" })).toEqual({
      filter: { size: "M", color: "black", minMillimes: 100_000, maxMillimes: 199_999, inStock: true, sort: "price_asc" },
      page: 2,
    });
  });
  it("drops junk and clamps the page", () => {
    expect(parseCatalogQuery({ price: "1-2", sort: "drop table", stock: "yes", page: "-4" })).toEqual({ filter: {}, page: 1 });
    expect(parseCatalogQuery({ page: "9999" }).page).toBe(50);
    expect(parseCatalogQuery({ page: "1.5" }).page).toBe(1);
    expect(parseCatalogQuery({ size: ["S", "M"] }).filter.size).toBe("S");
  });
  it("open-ended price range has no max", () => {
    expect(parseCatalogQuery({ price: "300-" }).filter).toEqual({ minMillimes: 300_000 });
  });
  it("trims and caps the search query", () => {
    expect(searchQuery("  tee ")).toBe("tee");
    expect(searchQuery(undefined)).toBe("");
    expect(searchQuery("x".repeat(500))).toHaveLength(100);
  });
});

describe("listProducts: every filter combination", () => {
  const sizes = [undefined, ...new Set(seed.products.flatMap((p) => p.variants.map((v) => v.size)))];
  const colors = [undefined, ...new Set(seed.products.flatMap((p) => p.variants.map((v) => v.colorName.toLowerCase())))];
  const prices = [undefined, ...PRICE_RANGES.map((r) => r.value)];

  it("returns only products that satisfy all active filters, correctly sorted", async () => {
    let combos = 0;
    for (const size of sizes) for (const color of colors) for (const price of prices) for (const stock of [undefined, "1"]) for (const { value: sort } of SORTS) {
      const { filter } = parseCatalogQuery({ size, color, price, stock, sort });
      const xs = await listProducts({ ...filter, collection: undefined });
      for (const p of xs) {
        expect(p.variants.some((v) => v.active && (!size || v.size === size) && (!color || v.colorName.toLowerCase() === color) && (!stock || v.stockOnHand > 0))).toBe(true);
        if (filter.minMillimes !== undefined) expect(effectivePrice(p)).toBeGreaterThanOrEqual(filter.minMillimes);
        if (filter.maxMillimes !== undefined) expect(effectivePrice(p)).toBeLessThanOrEqual(filter.maxMillimes);
      }
      const prices = xs.map(effectivePrice);
      if (sort === "price_asc") expect(prices).toEqual([...prices].sort((a, b) => a - b));
      if (sort === "price_desc") expect(prices).toEqual([...prices].sort((a, b) => b - a));
      combos++;
    }
    expect(combos).toBeGreaterThan(1000);
  });

  it("matches size and colour on the same variant", async () => {
    for (const p of await listProducts({ size: "M", color: "black" })) {
      expect(p.variants.some((v) => v.size === "M" && v.colorName === "Black")).toBe(true);
    }
  });
});
