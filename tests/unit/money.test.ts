import { describe, expect, it } from "vitest";
import { applyBps, formatTND, includedTax, sum, tnd } from "@/lib/money";

describe("money", () => {
  it("converts TND to integer millimes", () => {
    expect(tnd(89)).toBe(89_000);
    expect(tnd(0.1 + 0.2)).toBe(300); // float noise rounds away
  });
  it("formats with 3 decimals and thousands separators", () => {
    expect(formatTND(89_000)).toBe("89.000 TND");
    expect(formatTND(1_250_500)).toBe("1,250.500 TND");
    expect(formatTND(5)).toBe("0.005 TND");
  });
  it("rejects negative or fractional millimes", () => {
    expect(() => formatTND(-1)).toThrow();
    expect(() => formatTND(1.5)).toThrow();
    expect(() => tnd(-3)).toThrow();
  });
  it("applies basis points with floor", () => {
    expect(applyBps(99_999, 1000)).toBe(9_999);
    expect(applyBps(100_000, 0)).toBe(0);
  });
  it("derives VAT included in a 19% inclusive price", () => {
    expect(includedTax(119_000, 1900)).toBe(19_000);
    for (const bad of [-5000, -10000, 1.5, 10001, "1900" as unknown as number]) expect(() => includedTax(119_000, bad)).toThrow();
  });
  it("sums", () => expect(sum([1, 2, 3])).toBe(6));
});
