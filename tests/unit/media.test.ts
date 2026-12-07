import { describe, expect, it } from "vitest";
import { isMediaSrc, mediaPath, mediaUrl, PLACEHOLDER } from "@/lib/media";

const base = `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/`;

describe("media paths", () => {
  it("round-trips Storage paths and leaves site paths alone", () => {
    expect(mediaUrl("product-images/a.jpg")).toBe(`${base}product-images/a.jpg`);
    expect(mediaPath(mediaUrl("product-images/a.jpg"))).toBe("product-images/a.jpg");
    expect(mediaUrl("/stock/p01-1.jpg")).toBe("/stock/p01-1.jpg");
    expect(mediaUrl(null)).toBe(PLACEHOLDER);
  });
  it("accepts only site paths and our bucket URLs", () => {
    expect(isMediaSrc("/stock/p01-1.jpg")).toBe(true);
    expect(isMediaSrc(`${base}product-images/x/y.webp`)).toBe(true);
    for (const bad of ["//evil.com/x.jpg", "https://evil.com/x.jpg", `${base}private-bucket/x.jpg`, `${base}product-images/../x`, "/a\\b", "javascript:alert(1)"])
      expect(isMediaSrc(bad), bad).toBe(false);
  });
});
