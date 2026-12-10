import { NextRequest } from "next/server";
import { describe, expect, it } from "vitest";
import { proxy } from "@/proxy";

const action = (path: string, bytes: number) =>
  new NextRequest(`http://localhost${path}`, { method: "POST", headers: { "next-action": "x", "content-length": String(bytes) } });

describe("proxy: storefront Server Action body cap", () => {
  it("refuses a large storefront action body", async () => {
    expect((await proxy(action("/checkout", 200 * 1024))).status).toBe(413);
  });
  it("lets a normal storefront action through", async () => {
    expect((await proxy(action("/checkout", 2_000))).status).toBe(200);
  });
});
