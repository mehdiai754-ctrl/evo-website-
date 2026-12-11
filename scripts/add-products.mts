// One-off: creates the EVO drop products from public/stock/evo/*.webp through the admin save path (validation, stock ledger, audit).
// Prices, stock and copy are placeholders to edit in /admin/products. Run: npx tsx --conditions react-server scripts/add-products.mts <admin-user-id>
try { process.loadEnvFile(".env.local"); } catch {}
const { productFormSchema } = await import("../src/lib/validation/catalog");
const { saveProduct } = await import("../src/server/data/supabase/admin");

const actorId = process.argv[2];
if (!actorId) throw new Error("Pass an admin user id.");

const items: [name: string, category: string, color: string, hex: string, imgs: number[]][] = [
  ["Remember Why You Started Camo Long Sleeve", "Tops", "Camo", "#4B5320", [3, 2, 4, 5, 6, 7]],
  ["Portrait Graphic Tee", "Tops", "Black", "#111111", [11, 15, 12, 13, 14]],
  ["Gingham Wide-Leg Pant", "Bottoms", "Black/White", "#777777", [8, 9, 10]],
  ["Desert Camo Jogger", "Bottoms", "Camo", "#8B7D5A", [16, 17]],
  ["Urban Camo Baggy Pant", "Bottoms", "Grey Camo", "#5F6355", [18]],
  ["Forest Camo Baggy Pant", "Bottoms", "Green Camo", "#2F3B2A", [20]],
  ["Houndstooth Wide-Leg Pant", "Bottoms", "Black/White", "#555555", [21, 22, 23]],
  ["Abstract Print Pant", "Bottoms", "Grey", "#9A9A9A", [24, 26]],
  ["Leopard Denim Pant", "Bottoms", "Leopard", "#3A4A5C", [27, 28]],
  ["Paisley Print Pant", "Bottoms", "Green", "#3E6B5A", [29]],
];

for (const [i, [name, category, color, hex, imgs]] of items.entries()) {
  const code = `EVO${String(i + 1).padStart(2, "0")}`;
  const parsed = productFormSchema.parse({
    name, category, price: "99", status: "published",
    description: `${name} by EVO. Edit this description in the admin.`,
    variants: JSON.stringify(["S", "M", "L", "XL"].map((size) => ({ sku: `${code}-${size}`, colorName: color, colorHex: hex, size, stockOnHand: 10, lowStockThreshold: 2, active: true }))),
    images: JSON.stringify(imgs.map((n, k) => ({ src: `/stock/evo/${n}.webp`, alt: `${name}, photo ${k + 1}`, colorName: null }))),
    fitChart: "",
  });
  const r = await saveProduct(null, parsed, actorId);
  console.log(name, r.ok ? `created ${r.id}` : `FAILED: ${r.error}`);
}
process.exit(0);
