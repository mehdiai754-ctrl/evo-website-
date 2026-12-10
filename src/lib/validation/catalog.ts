import { z } from "zod";
import { tnd } from "@/lib/money";
import { isMediaSrc } from "@/lib/media";
import { fitDraftSchema } from "@/lib/fit/chart";

// Admin catalogue, content and settings forms (F9). Money is typed in TND and stored in millimes.
const text = (max: number, msg = "Required.") => z.string().trim().min(1, msg).max(max);
const slug = z.string().trim().toLowerCase().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Lowercase letters, digits and single dashes.").max(80);
const tndAmount = z.coerce.number().min(0, "Must be 0 or more.").max(100_000).transform(tnd);
const optional = <T extends z.ZodType>(s: T) => z.preprocess((v) => (v === "" || v == null ? null : v), s.nullable());
const checkbox = z.preprocess((v) => v === "on" || v === true, z.boolean());
const status = z.enum(["draft", "published", "archived"]);
/** Hidden inputs carry editable lists as JSON. */
const json = <T extends z.ZodType>(s: T) => z.preprocess((v) => { try { return JSON.parse(String(v)); } catch { return v; } }, s);
/** Form ids from formData.getAll(): always a string array. */
const ids = z.array(z.string()).default([]);

export const slugify = (s: string) => s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");

export const variantSchema = z.object({
  id: z.string().default(""),
  sku: z.string().trim().toUpperCase().regex(/^[A-Z0-9-]{3,40}$/, "SKU: 3–40 letters, digits or dashes."),
  colorName: text(40, "Colour name required."),
  colorHex: z.string().regex(/^#[0-9A-Fa-f]{6}$/, "Colour must be #RRGGBB."),
  size: text(20, "Size required."),
  stockOnHand: z.coerce.number().int("Stock must be a whole number.").min(0, "Stock cannot be negative.").max(100_000),
  lowStockThreshold: z.coerce.number().int().min(0).max(1000),
  /** Stock when the form was opened: only the admin's change is applied, so sales since then are not undone. */
  stockLoaded: z.number().int().min(0).max(100_000).optional(),
  active: z.boolean(),
});

export const productFormSchema = z
  .object({
    name: text(120, "Add a name."),
    slug: z.preprocess((v) => (v === "" ? undefined : v), slug.optional()),
    category: text(40, "Pick or type a category."),
    description: text(4000, "Add a description."),
    fabric: z.string().trim().max(300).default(""),
    care: z.string().trim().max(300).default(""),
    price: z.coerce.number().positive("Enter a price in TND.").max(100_000).transform(tnd),
    salePrice: optional(tndAmount),
    status,
    seoTitle: z.string().trim().max(70, "At most 70 characters.").default(""),
    seoDescription: z.string().trim().max(160, "At most 160 characters.").default(""),
    collectionIds: ids,
    variants: json(z.array(variantSchema).min(1, "Add at least one variant.")),
    /** Find my size draft (B9): partial is fine, it never blocks a save. */
    fitChart: z.preprocess((v) => (v === "" || v == null ? null : v), json(fitDraftSchema.nullable())),
    images: json(z.array(z.object({ src: z.string().refine(isMediaSrc, "Unknown image."), alt: z.string().trim().max(200), colorName: z.string().nullable() }))),
  })
  .superRefine((d, ctx) => {
    if (d.salePrice !== null && d.salePrice >= d.price) ctx.addIssue({ code: "custom", path: ["salePrice"], message: "Sale price must be below the price." });
    const skus = d.variants.map((v) => v.sku);
    if (new Set(skus).size !== skus.length) ctx.addIssue({ code: "custom", path: ["variants"], message: "Each variant needs its own SKU." });
    const combos = d.variants.map((v) => `${v.colorName.toLowerCase()}|${v.size.toLowerCase()}`);
    if (new Set(combos).size !== combos.length) ctx.addIssue({ code: "custom", path: ["variants"], message: "Two variants have the same colour and size." });
    if (d.status === "published" && !d.variants.some((v) => v.active)) ctx.addIssue({ code: "custom", path: ["status"], message: "A published product needs an active variant." });
  })
  .transform(({ price, salePrice, ...d }) => ({ ...d, slug: d.slug ?? slugify(d.name), priceMillimes: price, salePriceMillimes: salePrice }));
export type ProductInput = z.output<typeof productFormSchema>;

export const adjustmentSchema = z.object({
  variantId: z.string().min(1),
  delta: z.coerce.number().int("Whole number.").refine((n) => n !== 0, "Enter a change other than 0.").refine((n) => Math.abs(n) <= 10_000, "Too large."),
  reason: z.enum(["restock", "adjustment", "return", "correction"]),
  note: z.string().trim().max(200).default(""),
});

export const collectionFormSchema = z
  .object({
    name: text(80, "Add a name."),
    slug: z.preprocess((v) => (v === "" ? undefined : v), slug.optional()),
    description: z.string().trim().max(500).default(""),
    status,
    productIds: ids,
  })
  .transform((d) => ({ ...d, slug: d.slug ?? slugify(d.name) }));
export type CollectionInput = z.output<typeof collectionFormSchema>;

export const lookbookFormSchema = z
  .object({
    title: text(120, "Add a title."),
    slug: z.preprocess((v) => (v === "" ? undefined : v), slug.optional()),
    kind: z.enum(["lookbook", "campaign", "editorial"]),
    intro: z.string().trim().max(300).default(""),
    body: z.string().trim().max(4000).default(""),
    status,
    productIds: ids,
  })
  .transform((d) => ({ ...d, slug: d.slug ?? slugify(d.title) }));
export type LookbookInput = z.output<typeof lookbookFormSchema>;

// Browsers read "//host" and "/\host" as another site, so a second slash or any backslash is refused.
const href = z.string().trim().regex(/^\/(?![/\\])[^\s\\]*$/, "A site path starting with /.").max(200);
/** Editable text of each homepage section type (layout data such as product ids stays as is). */
export const sectionContentSchemas = {
  hero: z.object({
    eyebrow: z.string().trim().max(60), title: text(80), ctaLabel: text(40), ctaHref: href,
    image: z.string().refine(isMediaSrc, "Upload an image."),
    video: optional(z.string().refine((v) => isMediaSrc(v) && /\.(mp4|webm)$/.test(v), "Upload an MP4 or WebM video.")),
    // datetime-local has no zone: read it as Tunis time (UTC+1 all year, no DST).
    countdownEnd: optional(z.string().regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/, "Pick a date and time.")),
    countdownVisible: checkbox,
  }).refine((h) => !h.countdownVisible || h.countdownEnd, { message: "Set an end date to show the countdown.", path: ["countdownEnd"] })
    .transform(({ countdownEnd, countdownVisible, ...h }) => ({ ...h, countdown: countdownEnd ? { endsAt: `${countdownEnd}:00+01:00`, visible: countdownVisible } : null })),
  featured_collections: z.object({ title: text(80) }),
  product_rail: z.object({ title: text(80), limit: z.coerce.number().int().min(1).max(12) }),
  editorial: z.object({ title: text(80), body: text(600), href }),
  brand_story: z.object({ title: text(120), body: text(800) }),
  lookbook_preview: z.object({ lookbookSlug: slug }),
  banner: z.object({ text: text(120), href }),
} as const;

export const storeSettingsSchema = z.object({
  name: text(60),
  email: z.email("Enter a valid email."),
  phone: z.string().trim().regex(/^\+?[0-9 ]{8,16}$/, "Enter a phone number."),
  instagram: z.string().trim().max(60).default(""),
  address: z.string().trim().max(200).default(""),
  announcement: z.string().trim().max(120).default(""),
});

export const metaPixelSchema = z
  .object({ enabled: checkbox, pixelId: z.string().trim().regex(/^(\d{15,16})?$/, "A Pixel ID is 15–16 digits.") })
  .refine((d) => !d.enabled || d.pixelId, { path: ["pixelId"], message: "Add the Pixel ID to enable it." });

export const ga4Schema = z
  .object({ enabled: checkbox, measurementId: z.string().trim().toUpperCase().regex(/^(G-[A-Z0-9]{4,12})?$/, "Looks like G-XXXXXXXXXX.") })
  .refine((d) => !d.enabled || d.measurementId, { path: ["measurementId"], message: "Add the Measurement ID to enable it." });

export const shippingZoneSchema = z.object({
  id: z.string().min(1),
  rate: tndAmount,
  freeThreshold: optional(tndAmount),
  etaText: text(60),
});
