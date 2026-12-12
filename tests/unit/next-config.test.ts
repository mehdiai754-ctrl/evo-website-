import { describe, expect, it } from "vitest";
import { hasRemoteMatch } from "next/dist/shared/lib/match-remote-pattern";

describe("next.config images", () => {
  it("optimizes Storage images but never a hero video", async () => {
    process.env.NEXT_PUBLIC_SUPABASE_URL = "https://abc.supabase.co";
    const { default: config } = await import("../../next.config");
    const patterns = config.images!.remotePatterns!;
    const ok = (u: string) => hasRemoteMatch([], patterns, new URL(u));
    expect(ok("https://abc.supabase.co/storage/v1/object/public/product-images/2026-12/a.webp")).toBe(true);
    expect(ok("https://abc.supabase.co/storage/v1/object/public/campaign-images/2026-12/a.jpg")).toBe(true);
    expect(ok("https://abc.supabase.co/storage/v1/object/public/campaign-images/2026-12/a.mp4")).toBe(false);
    expect(ok("https://abc.supabase.co/storage/v1/object/public/campaign-images/2026-12/a.webm")).toBe(false);
    expect(ok("https://evil.example/storage/v1/object/public/x/a.jpg")).toBe(false);
    expect(config.images!.maximumResponseBody).toBe(11_000_000);
  });
});
