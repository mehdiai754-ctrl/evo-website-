import { describe, expect, it } from "vitest";
import { addLine, type CartLine } from "@/lib/cart";

const line = (over: Partial<CartLine> = {}): CartLine => ({
  variantId: "v1", slug: "tee", name: "Tee", colorName: "Black", size: "M", image: "/x.svg",
  unitPriceMillimes: 69_000, quantity: 1, maxQuantity: 3, ...over,
});

describe("addLine", () => {
  it("refuses an out-of-stock variant", () => {
    expect(addLine([], line({ maxQuantity: 0 }))).toBeNull();
  });

  it("refuses zero or negative quantity", () => {
    expect(addLine([], line({ quantity: 0 }))).toBeNull();
  });

  it("adds a new line, capped at stock", () => {
    expect(addLine([], line({ quantity: 5 }))).toEqual([line({ quantity: 3 })]);
  });

  it("merges into an existing line and caps the total", () => {
    const after = addLine([line({ quantity: 2 })], line({ quantity: 2 }));
    expect(after).toEqual([line({ quantity: 3 })]);
  });

  it("refuses when the cart already holds all the stock", () => {
    expect(addLine([line({ quantity: 3 })], line())).toBeNull();
  });

  it("keeps other lines untouched", () => {
    const other = line({ variantId: "v2" });
    expect(addLine([other], line())).toEqual([other, line()]);
  });
});
