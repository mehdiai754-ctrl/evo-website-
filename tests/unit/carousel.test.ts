import { describe, expect, it } from "vitest";
import { ease, offsetOf, SLOTS, slotAt } from "@/lib/carousel";

const d = SLOTS.desktop;

describe("carousel math", () => {
  it("hits the slot table exactly at integer offsets", () => {
    expect(slotAt(d, 0)).toEqual({ x: 44, w: 34 });
    expect(slotAt(d, 1)).toEqual({ x: 74, w: 8 });
    expect(slotAt(d, -2)).toEqual({ x: 12, w: 0 });
  });

  it("interpolates between neighbours and clamps past the table", () => {
    expect(slotAt(d, 0.5)).toEqual({ x: 59, w: 21 });
    expect(slotAt(d, 9)).toEqual({ x: 115, w: 9 });
  });

  it("wraps offsets into [-2, N-2)", () => {
    expect(offsetOf(0, 0, 7, -2)).toBe(0);
    expect(offsetOf(0, 2.5, 7, -2)).toBe(4.5); // past -2 it re-enters off screen on the right
    expect(offsetOf(3, 1, 7, -2)).toBe(2);
    expect(offsetOf(0, -100, 7, -2)).toBeGreaterThanOrEqual(-2);
  });

  it("eases symmetrically from 0 to 1", () => {
    expect(ease(0)).toBeCloseTo(0, 5);
    expect(ease(1)).toBeCloseTo(1, 5);
    expect(ease(0.5)).toBeCloseTo(0.5, 5);
    expect(ease(0.25)).toBeLessThan(0.25);
  });
});
