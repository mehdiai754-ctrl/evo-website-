import { describe, expect, it } from "vitest";
import * as seed from "@/server/data/mock/seed";
import { missingFitSizes } from "@/lib/fit/chart";
import { getHomepageSections, getShippingZoneForGovernorate, listBestSellers, listProducts } from "@/server/data/mock";

describe("mock seed", () => {
  it("has the counts PLAN.md F1 asks for", () => {
    expect(seed.products).toHaveLength(24);
    expect(seed.collections).toHaveLength(5);
    expect(seed.lookbooks).toHaveLength(2);
    expect(seed.governorates).toHaveLength(24);
    expect(seed.promoCodes).toHaveLength(4);
    expect(seed.orders).toHaveLength(40);
  });
  it("keeps ids, slugs, SKUs and order references unique", () => {
    const uniq = (xs: string[]) => new Set(xs).size === xs.length;
    expect(uniq(seed.products.map((p) => p.slug))).toBe(true);
    expect(uniq(seed.products.flatMap((p) => p.variants.map((v) => v.sku)))).toBe(true);
    expect(uniq(seed.orders.map((o) => o.reference))).toBe(true);
  });
  it("keeps order totals consistent and money integer", () => {
    for (const o of seed.orders) {
      expect(o.totalMillimes).toBe(o.subtotalMillimes - o.discountMillimes + o.shippingMillimes);
      expect(Number.isInteger(o.totalMillimes) && o.totalMillimes >= 0).toBe(true);
      expect(o.reference).toMatch(/^EVO-[A-Z0-9]{8}$/);
    }
  });
  it("gives every sized product its own complete fit chart (B9)", () => {
    for (const p of seed.products) {
      const sizes = [...new Set(p.variants.filter((v) => v.active).map((v) => v.size))];
      if (p.category === "Accessories") expect(p.fitChart).toBeNull();
      else expect(missingFitSizes(p.fitChart, sizes)).toEqual([]);
    }
  });
  it("sale prices are below list prices", () => {
    for (const p of seed.products) if (p.salePriceMillimes !== null) expect(p.salePriceMillimes).toBeLessThan(p.priceMillimes);
  });
  it("every governorate maps to a shipping zone", async () => {
    for (const g of seed.governorates) expect(await getShippingZoneForGovernorate(g.id)).not.toBeNull();
  });
  it("filters and sorts products", async () => {
    const asc = await listProducts({ sort: "price_asc" });
    expect(asc[0].name).toBe("Beanie Rib");
    expect((await listProducts({ collection: "outerwear" })).every((p) => p.category === "Outerwear")).toBe(true);
    expect(await listBestSellers(3)).toHaveLength(3);
  });
  it("homepage sections follow seed order and drop hidden ones", async () => {
    const original = [...seed.homepageSections];
    try {
      seed.homepageSections.reverse();
      seed.homepageSections[0].visible = false;
      const ids = (await getHomepageSections()).map((s) => s.id);
      expect(ids).toEqual(seed.homepageSections.slice(1).map((s) => s.id));
    } finally {
      original[original.length - 1].visible = true;
      seed.homepageSections.splice(0, Infinity, ...original);
    }
  });
});
