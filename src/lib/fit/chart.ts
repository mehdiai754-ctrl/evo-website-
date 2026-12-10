// Fit chart: garment measurements per size, stored as size_guides.fit_chart (B9). Validated on read and on admin save.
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

/** The chart if it covers every size the product sells, else null: an incomplete chart hides the feature. */
export function chartForSizes(chart: FitChart | null, sizes: string[]): FitChart | null {
  if (!chart || !sizes.length) return null;
  const covered = new Set(chart.sizes.map((s) => s.size));
  return sizes.every((s) => covered.has(s)) ? { ...chart, sizes: chart.sizes.filter((s) => sizes.includes(s.size)) } : null;
}

/** Reads stored JSON; anything invalid counts as "no chart". */
export const parseFitChart = (raw: unknown): FitChart | null => (raw == null ? null : fitChartSchema.safeParse(raw).data ?? null);
