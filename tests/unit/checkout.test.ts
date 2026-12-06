import { randomUUID } from "node:crypto";
import { describe, expect, it } from "vitest";
import { getOrderForConfirmation, placeOrder, quoteCart, trackOrder } from "@/server/data/mock";
import { products } from "@/server/data/mock/seed";
import { checkoutSchema } from "@/lib/validation/checkout";

const inStock = () => products.flatMap((p) => p.variants).find((v) => v.active && v.stockOnHand >= 2)!;
const input = (variantId: string, quantity: number, over = {}) =>
  checkoutSchema.parse({
    checkoutToken: randomUUID(), customerName: "Test Buyer", phone: "22 123 456", email: "", governorateId: "tunis",
    city: "Tunis", addressLine: "12 Rue de Rome", paymentMethod: "cod", termsAccepted: true, lines: [{ variantId, quantity }], ...over,
  });

describe("quoteCart", () => {
  it("re-prices from the catalogue, caps at stock and drops unknown lines", async () => {
    const v = inStock();
    const q = await quoteCart({ lines: [{ variantId: v.id, quantity: 999 }, { variantId: "nope", quantity: 1 }], governorateId: "tunis" });
    expect(q.lines).toHaveLength(1);
    expect(q.lines[0].quantity).toBe(v.stockOnHand);
    expect(q.notices).toHaveLength(2);
    expect(q.totalMillimes).toBe(q.subtotalMillimes - q.discountMillimes + (q.shippingMillimes ?? 0));
  });

  it("reports promo results", async () => {
    const v = inStock();
    expect((await quoteCart({ lines: [{ variantId: v.id, quantity: 1 }], promoCode: "summer26" })).promo).toMatchObject({ ok: false });
    const q = await quoteCart({ lines: [{ variantId: v.id, quantity: 1 }], promoCode: "WELCOME10" });
    expect(q.promo).toMatchObject({ ok: true, code: "WELCOME10" });
    expect(q.discountMillimes).toBeGreaterThan(0);
  });
});

describe("placeOrder", () => {
  it("creates an order, decrements stock, is idempotent and gates confirmation by token", async () => {
    const v = inStock();
    const before = v.stockOnHand;
    const order = input(v.id, 1);
    const r = await placeOrder(order);
    if (!r.ok) throw new Error(r.error);
    expect(r.reference).toMatch(/^EVO-[A-Z0-9]{8}$/);
    expect(v.stockOnHand).toBe(before - 1);

    expect(await placeOrder(order)).toEqual(r); // double submit
    expect(v.stockOnHand).toBe(before - 1);

    expect(await getOrderForConfirmation(r.reference, r.token)).toMatchObject({ reference: r.reference, phone: "+21622123456" });
    expect(await getOrderForConfirmation(r.reference, randomUUID())).toBeNull();

    const tracked = await trackOrder(r.reference, "+21622123456");
    expect(tracked).toMatchObject({ reference: r.reference, fulfilmentStatus: "pending_confirmation" });
    expect(tracked).not.toHaveProperty("addressLine");
    expect(await trackOrder(r.reference, "+21699999999")).toBeNull();
  });

  it("refuses more than stock, card payment and a used first-order code", async () => {
    const v = inStock();
    expect(await placeOrder(input(v.id, v.stockOnHand + 1))).toMatchObject({ ok: false });
    expect(await placeOrder(input(v.id, 1, { paymentMethod: "konnect" }))).toMatchObject({ ok: false });

    const phone = "55 000 111";
    expect(await placeOrder(input(v.id, 1, { phone, promoCode: "WELCOME10" }))).toMatchObject({ ok: true });
    expect(await placeOrder(input(inStock().id, 1, { phone, promoCode: "WELCOME10" }))).toMatchObject({ ok: false });
  });
});
