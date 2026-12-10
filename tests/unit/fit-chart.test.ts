import { describe, expect, it } from "vitest";
import { chartForProduct, fitChartSchema, missingFitSizes, parseFitDraft, type FitDraft } from "@/lib/fit/chart";

const tee: FitDraft = {
  category: "tee", fit: "regular", stretch: "none",
  sizes: [
    { size: "S", measures: { chest: 102, shoulders: 46 } },
    { size: "M", measures: { chest: 108 } },
    { size: "XXL", measures: { chest: 126, shoulders: 54 } },
  ],
};

describe("missingFitSizes", () => {
  it("lists every size when there is no chart", () => {
    expect(missingFitSizes(null, ["S", "M"])).toEqual(["S", "M"]);
  });
  it("lists sizes lacking a required measurement, in the product's order", () => {
    expect(missingFitSizes(tee, ["M", "S", "L"])).toEqual(["M", "L"]);
  });
  it("ignores chart rows for sizes the product no longer sells", () => {
    expect(missingFitSizes(tee, ["S"])).toEqual([]);
  });
  it("does not apply to garment type none or a product without sizes", () => {
    expect(missingFitSizes({ ...tee, category: "none" }, ["S"])).toBeNull();
    expect(missingFitSizes(tee, [])).toBeNull();
  });
  it("uses the measurements the category needs", () => {
    expect(missingFitSizes({ ...tee, category: "pants" }, ["S"])).toEqual(["S"]);
  });
});

describe("chartForProduct", () => {
  it("returns a strict chart with only the requested sizes, in that order", () => {
    const c = chartForProduct(tee, ["XXL", "S"]);
    expect(c?.sizes.map((s) => s.size)).toEqual(["XXL", "S"]);
    expect(fitChartSchema.safeParse(c).success).toBe(true);
  });
  it("is null while any size is incomplete, or for none", () => {
    expect(chartForProduct(tee, ["S", "M"])).toBeNull();
    expect(chartForProduct(null, ["S"])).toBeNull();
    expect(chartForProduct({ ...tee, category: "none" }, ["S"])).toBeNull();
  });
});

describe("parseFitDraft", () => {
  it("keeps a partial draft", () => {
    expect(parseFitDraft(tee)).toEqual(tee);
    expect(parseFitDraft({ ...tee, sizes: [] })).toEqual({ ...tee, sizes: [] });
  });
  it("treats out-of-range values and garbage as no chart", () => {
    expect(parseFitDraft({ ...tee, sizes: [{ size: "S", measures: { chest: 400 } }] })).toBeNull();
    expect(parseFitDraft({ category: "tee" })).toBeNull();
    expect(parseFitDraft(null)).toBeNull();
  });
});

describe("fitChartSchema", () => {
  it("still rejects missing critical measurements and duplicate sizes", () => {
    expect(fitChartSchema.safeParse({ ...tee, sizes: [tee.sizes[1]] }).success).toBe(false);
    expect(fitChartSchema.safeParse({ ...tee, sizes: [tee.sizes[0], tee.sizes[0]] }).success).toBe(false);
  });
});
