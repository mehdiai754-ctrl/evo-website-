import { describe, expect, it } from "vitest";
import { checkoutSchema, promoCodeSchema, trackOrderSchema } from "@/lib/validation/checkout";

const valid = {
  checkoutToken: "3f1c2b8e-9a4d-4c7e-8f2a-1b2c3d4e5f60",
  customerName: "Amira Trabelsi",
  phone: "22 123 456",
  governorateId: "tunis",
  city: "La Marsa",
  addressLine: "12 Rue de Carthage",
  paymentMethod: "cod",
  lines: [{ variantId: "p01-black-m", quantity: 1 }],
};

describe("checkoutSchema", () => {
  it("accepts a valid order and normalises the phone", () => {
    const r = checkoutSchema.parse(valid);
    expect(r.phone).toBe("+21622123456");
  });
  it("rejects a bad phone and an empty bag", () => {
    const r = checkoutSchema.safeParse({ ...valid, phone: "123", lines: [] });
    expect(r.success).toBe(false);
    const paths = r.error!.issues.map((i) => i.path[0]);
    expect(paths).toEqual(expect.arrayContaining(["phone", "lines"]));
  });
  it("rejects control characters Postgres cannot store, but keeps newlines in notes", () => {
    expect(checkoutSchema.safeParse({ ...valid, deliveryNotes: "x\u0000" }).success).toBe(false);
    expect(checkoutSchema.safeParse({ ...valid, customerName: "Lina\u0007 Ben Ali" }).success).toBe(false);
    expect(checkoutSchema.safeParse({ ...valid, deliveryNotes: "Ring twice\nThird floor" }).success).toBe(true);
  });
  it("caps delivery notes at 500 chars", () => {
    expect(checkoutSchema.safeParse({ ...valid, deliveryNotes: "x".repeat(501) }).success).toBe(false);
  });
  it("allows an empty email but rejects a malformed one", () => {
    expect(checkoutSchema.safeParse({ ...valid, email: "" }).success).toBe(true);
    expect(checkoutSchema.safeParse({ ...valid, email: "nope" }).success).toBe(false);
  });
});

describe("other schemas", () => {
  it("uppercases promo codes", () => expect(promoCodeSchema.parse(" welcome10 ")).toBe("WELCOME10"));
  it("validates track-order references", () => {
    expect(trackOrderSchema.safeParse({ reference: "evo-abcd2345", phone: "98765432" }).success).toBe(true);
    expect(trackOrderSchema.safeParse({ reference: "EVO-123", phone: "98765432" }).success).toBe(false);
  });
});
