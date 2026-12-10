// Fit chart: garment measurements per size, stored per product as products.fit_chart (B9).
// Stored as a lenient draft (what the admin typed); the storefront derives the strict FitChart only when it is complete.
import { z } from "zod";
import { CATEGORIES, FITS, MEASURES, MEASURE_WEIGHTS, STRETCHES, type Measure } from "./config";

export const fitChartSchema = z.object({
  category: z.enum(CATEGORIES),
  fit: z.enum(FITS),
  stretch: z.enum(STRETCHES),
  sizes: z.array(z.object({
    size: z.string().trim().min(1).max(12),
    measures: z.partialRecord(z.enum(MEASURES), z.number().positive().max(300)),
  })).min(1).max(20),
}).superRefine((c, ctx) => {
  const need = requiredMeasures(c.category);
  const seen = new Set<string>();
  c.sizes.forEach((s, i) => {
    if (seen.has(s.size)) ctx.addIssue({ code: "custom", path: ["sizes", i, "size"], message: `Size ${s.size} is listed twice.` });
    seen.add(s.size);
    for (const m of need) {
      if (s.measures[m] == null) ctx.addIssue({ code: "custom", path: ["sizes", i, "measures", m], message: `Size ${s.size}: ${m} is required for a ${c.category}.` });
    }
  });
});
export type FitChart = z.infer<typeof fitChartSchema>;

export const requiredMeasures = (category: FitChart["category"]) => Object.keys(MEASURE_WEIGHTS[category]) as Measure[];

const measure = z.number().positive().max(300);

/** What the admin saved: any subset of measurements. category "none" = the product has no Find my size. */
export const fitDraftSchema = z.object({
  category: z.enum([...CATEGORIES, "none"]),
  fit: z.enum(FITS),
  stretch: z.enum(STRETCHES),
  sizes: z.array(z.object({ size: z.string().trim().min(1).max(12), measures: z.partialRecord(z.enum(MEASURES), measure) })).max(40),
});
export type FitDraft = z.infer<typeof fitDraftSchema>;

/** Sizes (in `sizes` order) still missing a measurement; null when Find my size does not apply (type none, no sizes). */
export function missingFitSizes(draft: FitDraft | null, sizes: string[]): string[] | null {
  if (!sizes.length || draft?.category === "none") return null;
  if (!draft) return [...sizes];
  const need = requiredMeasures(draft.category as FitChart["category"]);
  return sizes.filter((size) => {
    const row = draft.sizes.find((s) => s.size === size);
    return !row || need.some((m) => row.measures[m] == null);
  });
}

/** The strict chart for the sizes the product sells, or null while incomplete: an incomplete chart hides the feature. */
export function chartForProduct(draft: FitDraft | null, sizes: string[]): FitChart | null {
  if (!draft || missingFitSizes(draft, sizes)?.length !== 0) return null;
  const rows = sizes.map((size) => draft.sizes.find((s) => s.size === size)!);
  return fitChartSchema.safeParse({ ...draft, sizes: rows }).data ?? null;
}

/** Reads stored JSON; anything invalid counts as "no chart". */
export const parseFitDraft = (raw: unknown): FitDraft | null => (raw == null ? null : fitDraftSchema.safeParse(raw).data ?? null);

/** Form boxes, keyed `<size>:<measure>`, as typed. */
export type FitInputs = Pick<FitDraft, "category" | "fit" | "stretch"> & { cells: Record<string, string> };

/** The draft to save: the product's sizes only, this type's measurements only; empty box = missing, "96,5" = 96.5, non-numbers become NaN (rejected on save). */
export function draftFromInputs({ cells, ...head }: FitInputs, sizes: string[]): FitDraft {
  if (head.category === "none") return { ...head, sizes: [] };
  const need = requiredMeasures(head.category);
  return {
    ...head,
    sizes: sizes.map((size) => ({
      size,
      measures: Object.fromEntries(need.flatMap((m) => {
        const v = (cells[`${size}:${m}`] ?? "").trim().replace(",", ".");
        return v ? [[m, Number(v)]] : [];
      })),
    })),
  };
}
