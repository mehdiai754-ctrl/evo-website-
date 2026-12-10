// Size-engine tuning (B9). Pure data: no imports, so the engine stays framework-free.
// All numbers are in cm. Circumferences for chest, waist and hips; straight widths/lengths for shoulders and leg length.
// Every value below is a PLACEHOLDER until checked against real fittings or a pattern-maker's grading; edit here, not in the engine.

export const MEASURES = ["shoulders", "chest", "waist", "hips", "legLength"] as const;
export type Measure = (typeof MEASURES)[number];
export const MEASURE_LABEL: Record<Measure, string> = { shoulders: "Shoulders", chest: "Chest", waist: "Waist", hips: "Hips", legLength: "Inseam" };

export const CATEGORIES = ["tee", "shirt", "hoodie", "jacket", "pants", "shorts"] as const;
export type Category = (typeof CATEGORIES)[number];
export const FITS = ["slim", "regular", "oversized"] as const;
export type Fit = (typeof FITS)[number];
export const STRETCHES = ["none", "low", "high"] as const;
export type Stretch = (typeof STRETCHES)[number];

export type Range = readonly [min: number, max: number];

/** Garment measurements a chart must have for every size, and how much each one counts. The first is the critical one(s). */
export const MEASURE_WEIGHTS: Record<Category, Partial<Record<Measure, number>>> = {
  tee: { chest: 3, shoulders: 1 },
  shirt: { chest: 3, shoulders: 1.5 },
  hoodie: { chest: 3, shoulders: 1 },
  jacket: { chest: 3, shoulders: 1.5 },
  pants: { waist: 3, hips: 3, legLength: 0.5 },
  shorts: { waist: 3, hips: 3 },
};
/** Measurements whose verdict becomes the size's verdict (tee: chest; pants: waist and hips). */
export const CRITICAL: Record<Category, Measure[]> = {
  tee: ["chest"], shirt: ["chest"], hoodie: ["chest"], jacket: ["chest"], pants: ["waist", "hips"], shorts: ["waist", "hips"],
};

// Target ease = garment minus body. placeholder: starting points from common menswear grading guidance
// (fitted tee ~5–10 cm chest ease, regular ~10–18, oversized 20+); to be tuned with real try-ons and return data.
const TOP: Record<Fit, Partial<Record<Measure, Range>>> = {
  slim: { chest: [4, 10], shoulders: [2, 6] },
  regular: { chest: [10, 18], shoulders: [4, 9] },
  oversized: { chest: [18, 34], shoulders: [8, 18] },
};
const BOTTOM: Record<Fit, Partial<Record<Measure, Range>>> = {
  slim: { waist: [0, 3], hips: [2, 7], legLength: [-3, 3] },
  regular: { waist: [1, 5], hips: [6, 12], legLength: [-3, 4] },
  oversized: { waist: [2, 8], hips: [10, 22], legLength: [-2, 6] },
};
const layer = (base: Record<Fit, Partial<Record<Measure, Range>>>, chestExtra: number) =>
  Object.fromEntries(Object.entries(base).map(([fit, r]) => [fit, { ...r, chest: r.chest && ([r.chest[0] + chestExtra, r.chest[1] + chestExtra] as const) }])) as Record<Fit, Partial<Record<Measure, Range>>>;

export const EASE: Record<Category, Record<Fit, Partial<Record<Measure, Range>>>> = {
  tee: TOP,
  shirt: TOP,
  hoodie: layer(TOP, 4), // placeholder: worn over a tee
  jacket: layer(TOP, 8), // placeholder: worn over a layer
  pants: BOTTOM,
  shorts: BOTTOM,
};

/** How far outside the target range still reads "runs small / large" rather than "too small / big". placeholder. */
export const TOLERANCE: Record<Measure, number> = { shoulders: 3, chest: 6, waist: 3, hips: 5, legLength: 4 };

/** Stretch lets a garment sit tighter: the lower ease bound drops by this much on circumferences. placeholder. */
export const STRETCH_ALLOWANCE: Record<Stretch, number> = { none: 0, low: 2, high: 5 };
export const STRETCH_APPLIES: Measure[] = ["chest", "waist", "hips"];

// ---- Body estimates from avatar base, height, weight and build.
// placeholder: linear fits around adult means (men ~175 cm / 75 kg, women ~163 cm / 62 kg, ANSUR II-style proportions),
// shifted by BMI and height. Replace with a regression on real customer data once there is some.
export type Gender = "man" | "woman";
export const BUILDS = ["slim", "balanced", "athletic", "broad"] as const;
export type Build = (typeof BUILDS)[number];

type Linear = { base: number; perBmi: number; perCm: number };
export const ESTIMATE: Record<Gender, { refHeight: number; refBmi: number; legRatio: number } & Record<Exclude<Measure, "legLength">, Linear>> = {
  man: {
    refHeight: 175, refBmi: 24.5, legRatio: 0.45,
    shoulders: { base: 41, perBmi: 0.25, perCm: 0.12 },
    chest: { base: 100, perBmi: 2.4, perCm: 0.15 },
    waist: { base: 88, perBmi: 3, perCm: 0.1 },
    hips: { base: 100, perBmi: 1.8, perCm: 0.2 },
  },
  woman: {
    refHeight: 163, refBmi: 23.3, legRatio: 0.44,
    shoulders: { base: 36.5, perBmi: 0.2, perCm: 0.1 },
    chest: { base: 92, perBmi: 2.2, perCm: 0.12 },
    waist: { base: 76, perBmi: 2.8, perCm: 0.1 },
    hips: { base: 100, perBmi: 2.2, perCm: 0.2 },
  },
};
/** cm added per build. placeholder. */
export const BUILD_SHIFT: Record<Build, Partial<Record<Measure, number>>> = {
  slim: { shoulders: -1, chest: -3, waist: -3, hips: -2 },
  balanced: {},
  athletic: { shoulders: 2, chest: 4, waist: -2 },
  broad: { shoulders: 2, chest: 4, waist: 4, hips: 3 },
};
