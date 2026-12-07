import { describe, expect, it } from "vitest";
import { parseConsent, toGa4, toMeta, type CommerceEvent } from "@/lib/analytics";

const item = { id: "p1", name: "Oval Logo Tee", variant: "Black / M", priceMillimes: 89_000, quantity: 2 };
const purchase: CommerceEvent = { name: "purchase", eventId: "EVO-ABCD1234", items: [item], valueMillimes: 185_500, shippingMillimes: 7_500, coupon: "WELCOME10" };

describe("consent cookie", () => {
  it("parses the current version only", () => {
    expect(parseConsent("1.1.0")).toEqual({ analytics: true, marketing: false });
    expect(parseConsent("1.0.1")).toEqual({ analytics: false, marketing: true });
    expect(parseConsent("0.1.1")).toBeNull(); // old version: ask again
    expect(parseConsent("granted")).toBeNull();
    expect(parseConsent(undefined)).toBeNull();
  });
});

describe("provider mapping", () => {
  it("GA4 purchase: TND decimals, reference as transaction id, COD", () => {
    expect(toGa4(purchase)).toEqual(["purchase", {
      transaction_id: "EVO-ABCD1234", currency: "TND", value: 185.5, shipping: 7.5, coupon: "WELCOME10", payment_type: "cod",
      items: [{ item_id: "p1", item_name: "Oval Logo Tee", item_variant: "Black / M", item_category: undefined, price: 89, quantity: 2 }],
    }]);
  });

  it("Meta add to cart: value is the line total", () => {
    expect(toMeta({ name: "add_to_cart", items: [item] })).toEqual(["AddToCart", {
      currency: "TND", content_type: "product", content_ids: ["p1"], contents: [{ id: "p1", quantity: 2, item_price: 89 }], num_items: 2, value: 178,
    }]);
  });

  it("drops anything that is not a known field (no customer data can leak)", () => {
    const leaky = { ...purchase, phone: "+21622000000", customerName: "Amira", items: [{ ...item, address: "1 Rue de Test" }] } as unknown as CommerceEvent;
    const out = JSON.stringify([toGa4(leaky), toMeta(leaky)]);
    expect(out).not.toMatch(/2162200|Amira|Rue de Test/);
  });
});
