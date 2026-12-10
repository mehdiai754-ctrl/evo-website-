// Shapes follow PLAN.md §7 (camelCase). Phase 2 maps Supabase rows onto these same types.
import type { Millimes } from "@/lib/money";
import type { FitChart } from "@/lib/fit/chart";

export type Status = "draft" | "published" | "archived";

export interface ProductImage { src: string; alt: string; colorName: string | null; width: number; height: number }

export interface Variant {
  id: string;
  sku: string;
  colorName: string;
  colorHex: string;
  size: string;
  stockOnHand: number;
  lowStockThreshold: number;
  active: boolean;
}

export interface Product {
  id: string;
  slug: string;
  name: string;
  category: string;
  description: string;
  fabric: string;
  care: string;
  specs: { label: string; value: string }[];
  priceMillimes: Millimes;
  salePriceMillimes: Millimes | null;
  status: Status;
  publishedAt: string;
  sizeGuide: SizeGuide | null;
  images: ProductImage[];
  variants: Variant[];
  /** Overrides for <title> and meta description; empty = derived from name/description. */
  seoTitle?: string;
  seoDescription?: string;
}

export interface SizeGuide {
  name: string; columns: string[]; rows: string[][]; notes: string;
  /** Garment measurements for Find my size (B9); null = feature hidden. */
  fitChart: FitChart | null;
}

export interface Collection {
  id: string;
  slug: string;
  name: string;
  description: string;
  image: string;
  status: Status;
  productIds: string[];
}

export interface Lookbook {
  id: string;
  kind: "lookbook" | "campaign" | "editorial";
  slug: string;
  title: string;
  intro: string;
  body: string;
  cover: string;
  status: Status;
  publishedAt: string;
  images: { src: string; alt: string; caption: string }[];
  productIds: string[];
}

export type HomepageSection =
  | { id: string; type: "hero"; visible: boolean; content: { eyebrow: string; title: string; image: string; video?: string | null; countdown?: { endsAt: string; visible: boolean } | null; cta: { label: string; href: string } } }
  | { id: string; type: "featured_collections"; visible: boolean; content: { title: string; collectionSlugs: string[] } }
  | { id: string; type: "product_rail"; visible: boolean; content: { title: string; source: "new" | "best_sellers" | "manual"; productIds?: string[]; limit: number } }
  | { id: string; type: "editorial"; visible: boolean; content: { title: string; body: string; image: string; href: string } }
  | { id: string; type: "brand_story"; visible: boolean; content: { title: string; body: string } }
  | { id: string; type: "lookbook_preview"; visible: boolean; content: { lookbookSlug: string } }
  | { id: string; type: "banner"; visible: boolean; content: { text: string; href: string } };

export interface ShippingZone { id: string; name: string; rateMillimes: Millimes; freeThresholdMillimes: Millimes | null; etaText: string }
export interface Governorate { id: string; name: string; zoneId: string }

export interface PromoCode {
  id: string;
  code: string;
  description: string;
  type: "percent" | "fixed" | "free_shipping";
  /** percent: basis points; fixed: millimes; free_shipping: 0 */
  value: number;
  startsAt: string;
  endsAt: string | null;
  minSubtotalMillimes: Millimes;
  maxDiscountMillimes: Millimes | null;
  usageLimit: number | null;
  perCustomerLimit: number | null;
  eligibility: "all" | "first_order";
  active: boolean;
  usesCount: number;
}

export type FulfilmentStatus = "pending_confirmation" | "confirmed" | "processing" | "shipped" | "delivered" | "cancelled" | "returned";
export type PaymentStatus = "unpaid" | "pending" | "paid" | "failed" | "refunded" | "partially_refunded";

export interface OrderItem {
  variantId: string;
  productId: string;
  productName: string;
  sku: string;
  colorName: string;
  size: string;
  image: string;
  unitPriceMillimes: Millimes;
  quantity: number;
  lineTotalMillimes: Millimes;
}

export interface Order {
  id: string;
  reference: string;
  fulfilmentStatus: FulfilmentStatus;
  paymentStatus: PaymentStatus;
  paymentMethod: "cod";
  customerName: string;
  phone: string;
  email: string | null;
  governorateId: string;
  city: string;
  addressLine: string;
  items: OrderItem[];
  subtotalMillimes: Millimes;
  discountMillimes: Millimes;
  shippingMillimes: Millimes;
  totalMillimes: Millimes;
  couponCode: string | null;
  deliveryNotes?: string | null;
  placedAt: string;
}

export interface QuoteLine {
  variantId: string;
  productId: string;
  slug: string;
  name: string;
  colorName: string;
  size: string;
  image: string;
  unitPriceMillimes: Millimes;
  quantity: number;
  /** Current stock: the client caps its line at this. */
  maxQuantity: number;
}

export interface Quote {
  lines: QuoteLine[];
  /** Lines dropped or reduced because of stock or availability, as human messages. */
  notices: string[];
  subtotalMillimes: Millimes;
  discountMillimes: Millimes;
  /** null until a governorate is chosen. */
  shippingMillimes: Millimes | null;
  totalMillimes: Millimes;
  etaText: string | null;
  promo: { code: string; ok: boolean; message: string } | null;
}

/** What /track-order may show: statuses, items and city only, never the address or phone (PLAN.md §16). */
export type TrackedOrder = Pick<Order, "reference" | "fulfilmentStatus" | "paymentStatus" | "paymentMethod" | "city" | "items" | "totalMillimes" | "placedAt">;

export interface ProductFilter {
  collection?: string;
  category?: string;
  q?: string;
  size?: string;
  color?: string;
  minMillimes?: Millimes;
  maxMillimes?: Millimes;
  inStock?: boolean;
  sort?: "new" | "price_asc" | "price_desc";
}

export interface OrderFilter { status?: FulfilmentStatus; q?: string }

/** Money movements (PLAN.md §7 `payments`). COD counts as revenue only once a charge is recorded as collected. */
export interface Payment { id: string; orderId: string; kind: "charge" | "refund"; amountMillimes: Millimes; note: string; at: string }

/** Admin history timeline (PLAN.md §7 `order_events`). */
export interface OrderEvent { id: string; orderId: string; kind: "placed" | "status" | "payment" | "note"; message: string; at: string }

/** Append-only stock ledger (PLAN.md §7 `inventory_movements`). Every stock change writes one. */
export type MovementReason = "opening" | "order" | "order_cancel" | "restock" | "adjustment" | "return" | "correction";
export interface InventoryMovement {
  id: string; variantId: string; productId: string; sku: string; delta: number; stockAfter: number;
  reason: MovementReason; orderId: string | null; note: string; at: string;
}

/** PLAN.md §7 `store_settings` keys used in Phase 1 (forms only; B5/B7 persist and wire them). */
export interface StoreSettings {
  store: { name: string; email: string; phone: string; instagram: string; address: string; announcement: string };
  metaPixel: { enabled: boolean; pixelId: string };
  ga4: { enabled: boolean; measurementId: string };
}
