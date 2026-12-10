// Size engine (B9): body + garment chart -> a verdict per size, one recommendation and a confidence level.
// Pure: no UI, framework or runtime imports beyond config data. Wording lives in the UI dictionary; this returns numbers and codes.
import {
  BUILD_SHIFT, CRITICAL, EASE, ESTIMATE, MEASURE_WEIGHTS, STRETCH_ALLOWANCE, STRETCH_APPLIES, TOLERANCE,
  type Build, type Gender, type Measure, type Range,
} from "./config";
import type { FitChart } from "./chart";

export type Body = Record<Measure, number>;
/** Where one measurement's ease sits against its target range. */
export type Position = "too_small" | "runs_small" | "fits" | "runs_large" | "too_big";
/** "fits" = within the intended ease but not the best size ("Also fits"); only one size is "recommended". */
export type Verdict = Position | "recommended";
export type Confidence = "high" | "medium" | "low";

export interface MeasureResult { measure: Measure; ease: number; target: Range; position: Position }
export interface SizeResult { size: string; verdict: Verdict; measures: MeasureResult[] }
export interface Recommendation {
  sizes: SizeResult[];
  /** null when no size fits within tolerance (body outside the size range). */
  recommended: string | null;
  confidence: Confidence;
}

const round = (n: number) => Math.round(n * 2) / 2;

/** Standard-proportion body from the avatar steps. The UI marks every value from here as estimated. */
export function estimateBody(p: { gender: Gender; heightCm: number; weightKg: number; build: Build }): Body {
  const e = ESTIMATE[p.gender];
  const bmi = p.weightKg / (p.heightCm / 100) ** 2;
  const shift = BUILD_SHIFT[p.build];
  const at = (m: Exclude<Measure, "legLength">) =>
    round(e[m].base + e[m].perBmi * (bmi - e.refBmi) + e[m].perCm * (p.heightCm - e.refHeight) + (shift[m] ?? 0));
  return { shoulders: at("shoulders"), chest: at("chest"), waist: at("waist"), hips: at("hips"), legLength: round(p.heightCm * e.legRatio) };
}

function position(ease: number, [lo, hi]: Range, tol: number): Position {
  if (ease < lo - tol) return "too_small";
  if (ease < lo) return "runs_small";
  if (ease > hi + tol) return "too_big";
  if (ease > hi) return "runs_large";
  return "fits";
}
const severity = (p: Position) => (p === "fits" ? 0 : p === "runs_small" || p === "runs_large" ? 1 : 2);

export function recommend(input: { body: Body; estimated: Measure[]; chart: FitChart }): Recommendation {
  const { body, chart } = input;
  const weights = MEASURE_WEIGHTS[chart.category];
  const targets = EASE[chart.category][chart.fit];
  const used = (Object.keys(weights) as Measure[]).filter((m) => targets[m]);
  const critical = CRITICAL[chart.category];

  const scored = chart.sizes.map((s) => {
    let penalty = 0;
    const measures = used.map((m): MeasureResult => {
      const [lo0, hi] = targets[m]!;
      const lo = STRETCH_APPLIES.includes(m) ? lo0 - STRETCH_ALLOWANCE[chart.stretch] : lo0;
      const ease = s.measures[m]! - body[m];
      const w = weights[m]!;
      penalty += w * (Math.max(lo - ease, ease - hi, 0) / TOLERANCE[m]) + 0.1 * w * (Math.abs(ease - (lo + hi) / 2) / (hi - lo));
      return { measure: m, ease: round(ease), target: [lo, hi], position: position(ease, [lo, hi], TOLERANCE[m]) };
    });
    // The worst critical measurement decides; a non-critical one that is clearly off still moves "fits" to "runs …".
    const crit = measures.filter((r) => critical.includes(r.measure));
    let base = crit.reduce<Position>((w, r) => (severity(r.position) > severity(w) ? r.position : w), "fits");
    const off = measures.find((r) => !critical.includes(r.measure) && severity(r.position) === 2);
    if (base === "fits" && off) base = off.position === "too_small" ? "runs_small" : "runs_large";
    return { size: s.size, base, measures, penalty };
  });

  const best = scored.reduce((a, b) => (b.penalty < a.penalty ? b : a));
  const recommended = severity(best.base) === 2 ? null : best.size;

  const estCritical = critical.filter((m) => input.estimated.includes(m)).length;
  let confidence: Confidence = estCritical === 0 ? "high" : estCritical === critical.length ? "low" : "medium";
  if (!recommended) confidence = "low";
  else if (best.base !== "fits" && confidence === "high") confidence = "medium";

  return {
    recommended,
    confidence,
    sizes: scored.map(({ size, base, measures }) => ({ size, measures, verdict: size === recommended ? "recommended" : base })),
  };
}
