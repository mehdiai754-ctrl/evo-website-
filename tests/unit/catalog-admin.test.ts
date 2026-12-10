import { describe, expect, it } from "vitest";
import { tnd } from "@/lib/money";
import { ga4Schema, metaPixelSchema, productFormSchema, sectionContentSchemas } from "@/lib/validation/catalog";
import {
  adjustStock, applyOrderAction, collectionIdsFor, duplicateProduct, getAdminProduct, listAdminSections, listMovements, moveSection, saveProduct,
  setProductStatus, updateSectionContent,
} from "@/server/data/mock";
import { collections, orders, products } from "@/server/data/mock/seed";
import { storeAnalytics } from "@/server/services/reports";
import type { Order } from "@/server/data/types";

const fd = (o: Record<string, unknown>) => ({
  name: "Test Hoodie", slug: "", category: "Tops", description: "Soft.", fabric: "", care: "", price: "199", salePrice: "", status: "published",
  seoTitle: "", seoDescription: "", collectionIds: ["c2"],
  variants: JSON.stringify([{ id: "", sku: "t-hood-blk-m", colorName: "Black", colorHex: "#000000", size: "M", stockOnHand: 5, lowStockThreshold: 2, active: true }]),
  images: JSON.stringify([{ src: "/placeholder/product.svg", alt: "Front", colorName: "Black" }]),
  ...o,
});

describe("product form schema", () => {
  it("parses TND to millimes, derives slug, upper-cases SKUs", () => {
    const d = productFormSchema.parse(fd({}));
    expect(d.priceMillimes).toBe(tnd(199));
    expect(d.slug).toBe("test-hoodie");
    expect(d.variants[0].sku).toBe("T-HOOD-BLK-M");
  });
  it("carries the fit chart draft, partial or absent, without blocking (B9)", () => {
    expect(productFormSchema.parse(fd({})).fitChart).toBeNull();
    expect(productFormSchema.parse(fd({ fitChart: "" })).fitChart).toBeNull();
    const draft = { category: "tee", fit: "regular", stretch: "none", sizes: [{ size: "M", measures: {} }] };
    expect(productFormSchema.parse(fd({ fitChart: JSON.stringify(draft) })).fitChart).toEqual(draft);
    expect(productFormSchema.safeParse(fd({ fitChart: JSON.stringify({ ...draft, sizes: [{ size: "M", measures: { chest: 0 } }] }) })).success).toBe(false);
  });
  it("rejects sale ≥ price, duplicate SKUs or colour/size, and publishing with no active variant", () => {
    expect(productFormSchema.safeParse(fd({ salePrice: "199" })).success).toBe(false);
    const v = { id: "", sku: "A-1", colorName: "Black", colorHex: "#000000", size: "M", stockOnHand: 1, lowStockThreshold: 1, active: false };
    expect(productFormSchema.safeParse(fd({ variants: JSON.stringify([v, { ...v, size: "L" }]) })).success).toBe(false);
    expect(productFormSchema.safeParse(fd({ variants: JSON.stringify([v, { ...v, sku: "A-2" }]) })).success).toBe(false);
    expect(productFormSchema.safeParse(fd({ variants: JSON.stringify([v]) })).success).toBe(false);
    expect(productFormSchema.safeParse(fd({ variants: JSON.stringify([{ ...v, stockOnHand: -1, active: true }]) })).success).toBe(false);
  });
});

describe("catalogue writes", () => {
  it("creates a product, logs its opening stock, and links collections", async () => {
    const r = await saveProduct(null, productFormSchema.parse(fd({})));
    expect(r.ok).toBe(true);
    const id = (r as { id: string }).id;
    const p = (await getAdminProduct(id))!;
    expect(p.variants[0].stockOnHand).toBe(5);
    expect((await saveProduct(null, productFormSchema.parse(fd({ name: "No Image Tee", images: "[]", variants: fd({}).variants.replace("t-hood", "t-noimg") })))).ok).toBe(true);
    expect(products.at(-1)!.images[0].src).toBe("/placeholder/product.svg"); // storefront needs images[0]
    expect(await collectionIdsFor(id)).toEqual(["c2"]);
    const [m] = await listMovements({ q: "T-HOOD-BLK-M" });
    expect(m).toMatchObject({ delta: 5, stockAfter: 5, reason: "restock" });

    // Edit: stock 5 → 2 is a correction of −3; leaving the collection unlinks it.
    const again = productFormSchema.parse(fd({ slug: p.slug, collectionIds: [], variants: JSON.stringify([{ ...p.variants[0], stockOnHand: 2 }]) }));
    expect((await saveProduct(id, again)).ok).toBe(true);
    expect((await listMovements({ q: "T-HOOD-BLK-M" }))[0]).toMatchObject({ delta: -3, stockAfter: 2, reason: "correction" });
    expect(collections.find((c) => c.id === "c2")!.productIds).not.toContain(id);
  });

  it("refuses a taken slug or SKU, and removing a variant that has orders", async () => {
    const seeded = products[0];
    expect(await saveProduct(null, productFormSchema.parse(fd({ slug: seeded.slug })))).toMatchObject({ ok: false, field: "slug" });
    const clash = JSON.stringify([{ id: "", sku: seeded.variants[0].sku, colorName: "X", colorHex: "#000000", size: "M", stockOnHand: 0, lowStockThreshold: 1, active: true }]);
    expect(await saveProduct(null, productFormSchema.parse(fd({ name: "Other", variants: clash })))).toMatchObject({ ok: false, field: "variants" });
    const sold = orders[0].items[0];
    const owner = products.find((p) => p.id === sold.productId)!;
    const kept = owner.variants.filter((v) => v.id !== sold.variantId);
    const input = productFormSchema.parse(fd({ name: owner.name, slug: owner.slug, status: "draft", variants: JSON.stringify(kept), collectionIds: [] }));
    expect(await saveProduct(owner.id, input)).toMatchObject({ ok: false, field: "variants" });
  });

  it("duplicates as a zero-stock draft with unique slug and SKUs", async () => {
    const src = products[1];
    const a = await duplicateProduct(src.id), b = await duplicateProduct(src.id);
    const pa = (await getAdminProduct((a as { id: string }).id))!, pb = (await getAdminProduct((b as { id: string }).id))!;
    expect(pa).toMatchObject({ status: "draft", slug: `${src.slug}-copy` });
    expect(pb.slug).toBe(`${src.slug}-copy2`);
    expect(pa.variants.every((v) => v.stockOnHand === 0)).toBe(true);
    expect(new Set([...src.variants, ...pa.variants, ...pb.variants].map((v) => v.sku)).size).toBe(src.variants.length * 3);
  });

  it("will not publish without an active variant", async () => {
    const p = (await getAdminProduct((await duplicateProduct(products[2].id) as { id: string }).id))!;
    p.variants.forEach((v) => (v.active = false));
    expect((await setProductStatus(p.id, "published")).ok).toBe(false);
  });
});

describe("inventory ledger", () => {
  it("adjusts stock, records the movement, and never goes negative", async () => {
    const v = products[3].variants[0];
    const before = v.stockOnHand;
    expect(await adjustStock({ variantId: v.id, delta: 4, reason: "restock", note: "PO-1" })).toEqual({ ok: true, stockAfter: before + 4 });
    expect((await listMovements({ q: v.sku }))[0]).toMatchObject({ delta: 4, stockAfter: before + 4, reason: "restock", note: "PO-1" });
    expect((await adjustStock({ variantId: v.id, delta: -(before + 5), reason: "adjustment", note: "" })).ok).toBe(false);
    expect(v.stockOnHand).toBe(before + 4);
  });

  it("logs an order_cancel movement when an order is cancelled", async () => {
    const o = orders.find((x) => x.fulfilmentStatus === "pending_confirmation")!;
    await applyOrderAction(o.id, { type: "status", to: "cancelled" });
    const m = (await listMovements({ q: o.items[0].sku })).find((x) => x.orderId === o.id);
    expect(m).toMatchObject({ reason: "order_cancel", delta: o.items.find((it) => it.sku === o.items[0].sku)!.quantity });
  });
});

describe("homepage editor", () => {
  it("moves sections and edits content, rejecting unknown lookbooks", async () => {
    const [first, second] = await listAdminSections();
    await moveSection(first.id, 1);
    expect((await listAdminSections()).slice(0, 2).map((s) => s.id)).toEqual([second.id, first.id]);
    await moveSection(second.id, -1); // already first: no-op
    expect((await listAdminSections())[0].id).toBe(second.id);

    const hero = (await listAdminSections()).find((s) => s.type === "hero")!;
    const form = { eyebrow: "New", title: "Daylight", ctaLabel: "Shop", ctaHref: "/shop", image: "/stock/hero-1.jpg", video: "", countdownEnd: "2027-01-01T00:00", countdownVisible: "on" };
    const content = sectionContentSchemas.hero.parse(form);
    await updateSectionContent(hero.id, content);
    expect(hero.content).toMatchObject({ title: "Daylight", cta: { label: "Shop", href: "/shop" }, video: null, countdown: { endsAt: "2027-01-01T00:00:00+01:00", visible: true } });
    expect(Date.parse(hero.content.countdown!.endsAt)).toBe(Date.UTC(2026, 11, 31, 23));
    expect(sectionContentSchemas.hero.safeParse({ ...form, ctaHref: "https://evil.example" }).success).toBe(false);
    for (const ctaHref of ["//evil.example", "/\\evil.example", "/shop\\x"]) expect(sectionContentSchemas.hero.safeParse({ ...form, ctaHref }).success).toBe(false);
    expect(sectionContentSchemas.hero.safeParse({ ...form, ctaHref: "/" }).success).toBe(true);
    expect(sectionContentSchemas.hero.safeParse({ ...form, video: "/stock/hero-1.jpg" }).success).toBe(false);
    expect(sectionContentSchemas.hero.safeParse({ ...form, countdownEnd: "" }).success).toBe(false); // visible needs a date
    expect(sectionContentSchemas.hero.parse({ ...form, countdownEnd: "", countdownVisible: undefined }).countdown).toBeNull();

    const lb = (await listAdminSections()).find((s) => s.type === "lookbook_preview")!;
    expect(await updateSectionContent(lb.id, { lookbookSlug: "nope" })).toMatchObject({ ok: false });
  });
});

describe("settings schemas", () => {
  it("validates marketing IDs", () => {
    expect(metaPixelSchema.safeParse({ enabled: "on", pixelId: "" }).success).toBe(false);
    expect(metaPixelSchema.safeParse({ enabled: "on", pixelId: "123456789012345" }).success).toBe(true);
    expect(ga4Schema.parse({ enabled: "on", measurementId: "g-abc123" }).measurementId).toBe("G-ABC123");
    expect(ga4Schema.safeParse({ measurementId: "UA-1" }).success).toBe(false);
  });
});

describe("store analytics", () => {
  it("groups non-cancelled sales by category and governorate", () => {
    const base = { reference: "R", paymentStatus: "paid", phone: "", email: null, city: "", addressLine: "", subtotalMillimes: 0, discountMillimes: 0,
      shippingMillimes: 0, couponCode: null, placedAt: "" } as const;
    const item = (productId: string, q: number, total: number) => ({ variantId: "v", productId, productName: "", sku: "", colorName: "", size: "", image: "",
      unitPriceMillimes: total / q, quantity: q, lineTotalMillimes: total });
    const os: Order[] = [
      { ...base, id: "1", fulfilmentStatus: "delivered", paymentMethod: "cod", customerName: "", governorateId: "tunis", items: [item("a", 2, 200), item("b", 1, 50)], totalMillimes: 250, couponCode: "X" },
      { ...base, id: "2", fulfilmentStatus: "confirmed", paymentMethod: "cod", customerName: "", governorateId: "sfax", items: [item("a", 1, 100)], totalMillimes: 100 },
      { ...base, id: "3", fulfilmentStatus: "cancelled", paymentMethod: "cod", customerName: "", governorateId: "sfax", items: [item("a", 9, 900)], totalMillimes: 900 },
    ];
    const r = storeAnalytics(os, [{ id: "a", category: "Tops" }, { id: "b", category: "Bottoms" }] as never, (id) => id.toUpperCase());
    expect(r.orders).toBe(2);
    expect(r.units).toBe(4);
    expect(r.byCategory).toEqual([{ key: "Tops", salesMillimes: 300, count: 3 }, { key: "Bottoms", salesMillimes: 50, count: 1 }]);
    expect(r.byGovernorate.map((g) => g.key)).toEqual(["TUNIS", "SFAX"]);
    expect(r.couponOrderShare).toBe(0.5);
  });
});
