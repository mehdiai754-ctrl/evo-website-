import { describe, expect, it } from "vitest";
import { rateLimitKey } from "@/server/client-ip";

describe("rateLimitKey", () => {
  it("keys IPv4 as given and IPv6 on its /64", () => {
    expect(rateLimitKey("198.51.100.7", true)).toBe("198.51.100.7");
    expect(rateLimitKey("2001:db8:aa:bb:1:2:3:4", true)).toBe("2001:db8:aa:bb::/64");
    expect(rateLimitKey("2001:db8:aa:bb:ffff::9", true)).toBe("2001:db8:aa:bb::/64");
    expect(rateLimitKey("2001:DB8::1", true)).toBe("2001:db8:0:0::/64");
  });
  it("refuses a missing or junk header in production, shares one bucket elsewhere", () => {
    expect(rateLimitKey(null, true)).toBeNull();
    expect(rateLimitKey("x".repeat(500), true)).toBeNull();
    expect(rateLimitKey("1.2.3.4, 5.6.7.8", true)).toBeNull();
    expect(rateLimitKey(null, false)).toBe("unknown");
  });
});
