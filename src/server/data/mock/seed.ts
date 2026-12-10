// Demo seed for Phase 1. Deterministic (seeded PRNG, fixed base date) so server renders are stable.
import { tnd, sum } from "@/lib/money";
import type {
  Collection, Governorate, HomepageSection, Lookbook, Order, OrderItem, Product, PromoCode, ShippingZone, SizeGuide, Variant,
} from "../types";

function prng(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const rand = prng(2026);
const pick = <T,>(xs: readonly T[]) => xs[Math.floor(rand() * xs.length)];
const int = (min: number, max: number) => min + Math.floor(rand() * (max - min + 1));

// shortcut: free Unsplash stand-ins (public/stock, credits in CREDITS.json) until the client supplies photography (PLAN.md §1 risk 1).
// Each product reuses its two photos for every colour; swap the paths when real shots arrive.
const BASE_DATE = Date.UTC(2026, 11, 6);
const daysAgo = (d: number) => new Date(BASE_DATE - d * 86_400_000).toISOString();

const COLORS = {
  Black: "#0A0A0A", White: "#FFFFFF", Stone: "#D9D6CF", Charcoal: "#3A3A3A", Washed: "#5B6470", Olive: "#55583F",
} as const;
type ColorName = keyof typeof COLORS;

const APPAREL: SizeGuide = {
  name: "Apparel (unisex)",
  columns: ["Size", "Chest (cm)", "Length (cm)"],
  rows: [["XS", "96", "68"], ["S", "102", "70"], ["M", "108", "72"], ["L", "114", "74"], ["XL", "120", "76"]],
  notes: "Relaxed fit. Size down for a closer silhouette.",
  // PLACEHOLDER fit chart (B9 demo only): chest is from the table above, shoulders are made up. Replace with real flat measurements.
  fitChart: {
    category: "tee", fit: "regular", stretch: "low",
    sizes: [["XS", 96, 44], ["S", 102, 46], ["M", 108, 48], ["L", 114, 50], ["XL", 120, 52]].map(([size, chest, shoulders]) => ({ size: String(size), measures: { chest: Number(chest), shoulders: Number(shoulders) } })),
  },
};
const BOTTOMS: SizeGuide = {
  name: "Bottoms",
  columns: ["Size", "Waist (cm)", "Inseam (cm)"],
  rows: [["28", "72", "78"], ["30", "77", "79"], ["32", "82", "80"], ["34", "87", "81"], ["36", "92", "82"]],
  notes: "Measured flat, doubled.",
  // PLACEHOLDER fit chart (B9 demo only): waist and inseam are from the table above, hips are made up. Replace with real flat measurements.
  fitChart: {
    category: "pants", fit: "regular", stretch: "none",
    sizes: [["28", 72, 94, 78], ["30", 77, 99, 79], ["32", 82, 104, 80], ["34", 87, 109, 81], ["36", 92, 114, 82]].map(([size, waist, hips, legLength]) => ({ size: String(size), measures: { waist: Number(waist), hips: Number(hips), legLength: Number(legLength) } })),
  },
};

const TOP_SIZES = ["XS", "S", "M", "L", "XL"];
const BOTTOM_SIZES = ["28", "30", "32", "34", "36"];

// [name, category, price TND, sale TND | null, colours, publishedDaysAgo]
const RAW: [string, string, number, number | null, ColorName[], number][] = [
  ["Oval Logo Tee", "Tops", 69, null, ["Black", "White"], 3],
  ["Sparkle Heavyweight Tee", "Tops", 79, null, ["White", "Stone"], 5],
  ["Distressed Boxy Tee", "Tops", 75, 59, ["Washed", "Black"], 40],
  ["Long Sleeve Signal Tee", "Tops", 89, null, ["Black", "Charcoal"], 9],
  ["Ribbed Tank", "Tops", 49, null, ["White", "Black"], 60],
  ["Overshirt No. 1", "Tops", 159, null, ["Olive", "Charcoal"], 12],
  ["Nightshift Hoodie", "Knitwear", 189, null, ["Black", "Stone"], 2],
  ["Zip Hoodie Grain", "Knitwear", 199, 149, ["Charcoal"], 75],
  ["Crewneck Sweat", "Knitwear", 149, null, ["Stone", "Black", "Olive"], 20],
  ["Brushed Knit Sweater", "Knitwear", 219, null, ["Charcoal", "Stone"], 15],
  ["Cargo Trouser 01", "Bottoms", 179, null, ["Black", "Olive"], 6],
  ["Wide Leg Denim", "Bottoms", 199, null, ["Washed", "Black"], 18],
  ["Parachute Pant", "Bottoms", 169, 129, ["Black", "Stone"], 90],
  ["Track Pant Line", "Bottoms", 139, null, ["Black"], 25],
  ["Sweat Short", "Bottoms", 89, 69, ["Charcoal", "Stone"], 110],
  ["Carpenter Short", "Bottoms", 109, null, ["Olive"], 45],
  ["Coach Jacket", "Outerwear", 259, null, ["Black"], 4],
  ["Padded Bomber", "Outerwear", 329, null, ["Black", "Olive"], 8],
  ["Washed Denim Jacket", "Outerwear", 289, 229, ["Washed"], 70],
  ["Technical Shell", "Outerwear", 349, null, ["Charcoal", "Black"], 30],
  ["Logo Cap", "Accessories", 59, null, ["Black", "Stone"], 10],
  ["Beanie Rib", "Accessories", 45, null, ["Black", "Charcoal", "Olive"], 14],
  ["Canvas Tote", "Accessories", 55, null, ["Stone"], 35],
  ["Crossbody Bag", "Accessories", 119, null, ["Black"], 22],
];

const slugify = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");

export const products: Product[] = RAW.map(([name, category, price, sale, colors, published], i) => {
  const id = `p${String(i + 1).padStart(2, "0")}`;
  const slug = slugify(name);
  const sizes = category === "Accessories" ? ["One size"] : category === "Bottoms" ? BOTTOM_SIZES : TOP_SIZES;
  const variants: Variant[] = colors.flatMap((c) =>
    sizes.map((size) => ({
      id: `${id}-${slugify(c)}-${slugify(size)}`,
      sku: `EVO-${id.toUpperCase()}-${c.slice(0, 3).toUpperCase()}-${size === "One size" ? "OS" : size}`,
      colorName: c,
      colorHex: COLORS[c],
      size,
      stockOnHand: rand() < 0.12 ? 0 : int(1, 18),
      lowStockThreshold: 3,
      active: true,
    })),
  );
  return {
    id, slug, name, category,
    description: `${name} from the EVO core range. Cut for a relaxed, street-ready silhouette and finished with the oval mark.`,
    fabric: category === "Accessories" ? "100% cotton canvas" : category === "Outerwear" ? "100% nylon shell, polyester lining" : "100% cotton, 320 gsm",
    care: "Machine wash cold, inside out. Do not tumble dry.",
    specs: [{ label: "Fit", value: "Relaxed" }, { label: "Made in", value: "Tunisia" }],
    priceMillimes: tnd(price),
    salePriceMillimes: sale === null ? null : tnd(sale),
    status: "published",
    publishedAt: daysAgo(published),
    sizeGuide: category === "Accessories" ? null : category === "Bottoms" ? BOTTOMS : APPAREL,
    images: colors.flatMap((c) => [0, 1].map((n) => ({
      src: `/stock/${id}-${n + 1}.jpg`, alt: `${name} in ${c}${n ? ", second view" : ""}`, colorName: c, width: 1200, height: 1500,
    }))),
    variants,
  };
});

const byCategory = (c: string) => products.filter((p) => p.category === c).map((p) => p.id);

export const collections: Collection[] = [
  { id: "c1", slug: "new-in", name: "New In", description: "The latest drops.", image: "/stock/col-new-in-1.jpg", status: "published",
    productIds: [...products].sort((a, b) => b.publishedAt.localeCompare(a.publishedAt)).slice(0, 8).map((p) => p.id) },
  { id: "c2", slug: "essentials", name: "Essentials", description: "Tees, sweats and the pieces you live in.", image: "/stock/col-essentials-1.jpg", status: "published",
    productIds: ["p01", "p02", "p05", "p09", "p14", "p21"] },
  { id: "c3", slug: "outerwear", name: "Outerwear", description: "Layers built for the city.", image: "/stock/col-outerwear-1.jpg", status: "published", productIds: byCategory("Outerwear") },
  { id: "c4", slug: "nightshift", name: "Nightshift", description: "The AW26 campaign collection, after dark.", image: "/stock/col-nightshift-1.jpg", status: "published",
    productIds: ["p04", "p07", "p11", "p17", "p18", "p22"] },
  { id: "c5", slug: "sale", name: "Sale", description: "Last pieces, reduced.", image: "/stock/col-sale-1.jpg", status: "published",
    productIds: products.filter((p) => p.salePriceMillimes !== null).map((p) => p.id) },
];

export const lookbooks: Lookbook[] = [
  { id: "l1", kind: "campaign", slug: "nightshift-aw26", title: "Nightshift — AW26", intro: "Shot after midnight across Tunis.",
    body: "Neon, concrete and the city that never quite sleeps.", cover: "/stock/lb-nightshift-1.jpg", status: "published", publishedAt: daysAgo(2),
    images: [1, 2, 3, 4, 5, 6].map((n) => ({ src: `/stock/lb-nightshift-${n + 1}.jpg`, alt: `Nightshift look ${n}`, caption: `Look ${String(n).padStart(2, "0")}` })),
    productIds: ["p07", "p11", "p17", "p18"] },
  { id: "l2", kind: "lookbook", slug: "summer-26", title: "Summer 26", intro: "Heat, salt and heavyweight cotton.",
    body: "A coastal edit of the core range.", cover: "/stock/lb-summer-1.jpg", status: "published", publishedAt: daysAgo(150),
    images: [1, 2, 3, 4].map((n) => ({ src: `/stock/lb-summer-${n + 1}.jpg`, alt: `Summer look ${n}`, caption: `Look ${String(n).padStart(2, "0")}` })),
    productIds: ["p01", "p05", "p15", "p16"] },
];

// Order and visibility here drive the homepage (F3); the admin editor (F9) edits this list.
export const homepageSections: HomepageSection[] = [
  { id: "h1", type: "hero", visible: true, content: { eyebrow: "AW26 campaign", title: "Nightshift", image: "/stock/hero-1.jpg", cta: { label: "Shop the drop", href: "/collections/nightshift" } } },
  { id: "h2", type: "featured_collections", visible: true, content: { title: "Shop by collection", collectionSlugs: ["essentials", "outerwear", "sale"] } },
  { id: "h3", type: "product_rail", visible: true, content: { title: "New in", source: "new", limit: 8 } },
  { id: "h4", type: "product_rail", visible: true, content: { title: "Best sellers", source: "best_sellers", limit: 8 } },
  { id: "h5", type: "product_rail", visible: true, content: { title: "Featured", source: "manual", productIds: ["p04", "p07", "p11", "p17"], limit: 4 } },
  { id: "h6", type: "editorial", visible: true, content: { title: "After dark, in Tunis", body: "Nightshift is a study in neon, concrete and heavyweight cotton. Shot across the medina at 3 a.m.", image: "/stock/editorial-1.jpg", href: "/lookbook/nightshift-aw26" } },
  { id: "h7", type: "brand_story", visible: true, content: { title: "Underground roots, editorial eye.", body: "EVO is streetwear designed in Tunis and made in Tunisian ateliers, in small runs. No restocks for the sake of it: when a piece is gone, it is gone." } },
  { id: "h8", type: "lookbook_preview", visible: true, content: { lookbookSlug: "nightshift-aw26" } },
];

export const shippingZones: ShippingZone[] = [
  { id: "z1", name: "Grand Tunis", rateMillimes: tnd(7), freeThresholdMillimes: tnd(250), etaText: "1–2 business days" },
  { id: "z2", name: "North & Coast", rateMillimes: tnd(8), freeThresholdMillimes: tnd(250), etaText: "2–3 business days" },
  { id: "z3", name: "Centre & South", rateMillimes: tnd(9), freeThresholdMillimes: tnd(250), etaText: "3–4 business days" },
];

const GOV: [string, string][] = [
  ["Tunis", "z1"], ["Ariana", "z1"], ["Ben Arous", "z1"], ["Manouba", "z1"],
  ["Nabeul", "z2"], ["Zaghouan", "z2"], ["Bizerte", "z2"], ["Béja", "z2"], ["Jendouba", "z2"], ["Le Kef", "z2"], ["Siliana", "z2"],
  ["Sousse", "z2"], ["Monastir", "z2"], ["Mahdia", "z2"], ["Sfax", "z2"],
  ["Kairouan", "z3"], ["Kasserine", "z3"], ["Sidi Bouzid", "z3"], ["Gabès", "z3"], ["Medenine", "z3"], ["Tataouine", "z3"],
  ["Gafsa", "z3"], ["Tozeur", "z3"], ["Kebili", "z3"],
];
export const governorates: Governorate[] = GOV.map(([name, zoneId]) => ({ id: slugify(name), name, zoneId }));

export const promoCodes: PromoCode[] = [
  { id: "pc1", code: "WELCOME10", description: "10% off your first order", type: "percent", value: 1000, startsAt: daysAgo(120), endsAt: null,
    minSubtotalMillimes: 0, maxDiscountMillimes: tnd(50), usageLimit: null, perCustomerLimit: 1, eligibility: "first_order", active: true, usesCount: 0 },
  { id: "pc2", code: "NIGHTSHIFT20", description: "20 TND off orders over 200 TND", type: "fixed", value: tnd(20), startsAt: daysAgo(5), endsAt: daysAgo(-25),
    minSubtotalMillimes: tnd(200), maxDiscountMillimes: null, usageLimit: 200, perCustomerLimit: 1, eligibility: "all", active: true, usesCount: 0 },
  { id: "pc3", code: "FREESHIP", description: "Free delivery", type: "free_shipping", value: 0, startsAt: daysAgo(30), endsAt: null,
    minSubtotalMillimes: tnd(100), maxDiscountMillimes: null, usageLimit: null, perCustomerLimit: null, eligibility: "all", active: true, usesCount: 0 },
  { id: "pc4", code: "SUMMER26", description: "15% off — expired summer campaign", type: "percent", value: 1500, startsAt: daysAgo(180), endsAt: daysAgo(90),
    minSubtotalMillimes: 0, maxDiscountMillimes: null, usageLimit: 500, perCustomerLimit: 1, eligibility: "all", active: false, usesCount: 0 },
];

const REF_ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
const FIRST = ["Yassine", "Amira", "Mehdi", "Sarra", "Omar", "Ines", "Aziz", "Nour", "Skander", "Rania", "Hamza", "Lina"];
const LAST = ["Ben Ali", "Trabelsi", "Jebali", "Mansouri", "Gharbi", "Haddad", "Bouazizi", "Chaabane", "Karray", "Ayari"];
const STATUSES: Order["fulfilmentStatus"][] = [
  "pending_confirmation", "confirmed", "processing", "shipped", "delivered", "delivered", "delivered", "cancelled", "returned",
];

export const orders: Order[] = Array.from({ length: 40 }, (_, i) => {
  const items: OrderItem[] = Array.from({ length: int(1, 3) }, () => {
    const p = pick(products);
    const v = pick(p.variants);
    const unit = p.salePriceMillimes ?? p.priceMillimes;
    const quantity = int(1, 2);
    return { variantId: v.id, productId: p.id, productName: p.name, sku: v.sku, colorName: v.colorName, size: v.size,
      image: p.images[0].src, unitPriceMillimes: unit, quantity, lineTotalMillimes: unit * quantity };
  });
  const gov = pick(governorates);
  const zone = shippingZones.find((z) => z.id === gov.zoneId)!;
  const subtotal = sum(items.map((it) => it.lineTotalMillimes));
  const promo = rand() < 0.25 ? promoCodes[i % 3] : null;
  const discount = promo?.type === "percent" ? Math.min(Math.floor((subtotal * promo.value) / 10000), promo.maxDiscountMillimes ?? Infinity)
    : promo?.type === "fixed" ? Math.min(promo.value, subtotal) : 0;
  const shipping = promo?.type === "free_shipping" || subtotal - discount >= (zone.freeThresholdMillimes ?? Infinity) ? 0 : zone.rateMillimes;
  if (promo) promo.usesCount++;
  const fulfilmentStatus = i < 4 ? "pending_confirmation" : pick(STATUSES);
  rand(); // was the card/COD draw; kept so the rest of the sample data does not shift
  const paymentMethod = "cod";
  const paymentStatus: Order["paymentStatus"] =
    fulfilmentStatus === "returned" ? "refunded" : fulfilmentStatus === "delivered" ? "paid" : "unpaid";
  const first = pick(FIRST);
  return {
    id: `o${String(i + 1).padStart(3, "0")}`,
    reference: "EVO-" + Array.from({ length: 8 }, () => pick([...REF_ALPHABET])).join(""),
    fulfilmentStatus, paymentStatus, paymentMethod,
    customerName: `${first} ${pick(LAST)}`,
    phone: `+216${pick(["2", "5", "9"])}${String(int(0, 9_999_999)).padStart(7, "0")}`,
    email: rand() < 0.5 ? `${first.toLowerCase()}${i}@example.com` : null,
    governorateId: gov.id, city: gov.name, addressLine: `${int(1, 120)} Rue de la Liberté`,
    items, subtotalMillimes: subtotal, discountMillimes: discount, shippingMillimes: shipping,
    totalMillimes: subtotal - discount + shipping,
    couponCode: promo?.code ?? null,
    placedAt: new Date(BASE_DATE - i * 1.5 * 86_400_000 - int(0, 80_000_000)).toISOString(),
  };
});
