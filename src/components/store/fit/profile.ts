// The shopper's avatar answers, kept in this browser only (B9 privacy line). Never sent anywhere.
import { MEASURES, type Build, type Gender, type Measure } from "@/lib/fit/config";

export const LIMITS = { height: [140, 220], weight: [40, 150] } as const;
/** Accepted body measurements in cm. */
export const MEASURE_LIMITS: Record<Measure, readonly [number, number]> = {
  shoulders: [25, 70], chest: [60, 180], waist: [50, 180], hips: [60, 190], legLength: [55, 110],
};

export interface Profile {
  gender: Gender | null;
  heightCm: number;
  weightKg: number;
  build: Build;
  /** Only the measurements the shopper typed; everything else is estimated. */
  measured: Partial<Record<Measure, number>>;
  unit: "cm" | "in";
}
export const DEFAULT_PROFILE: Profile = { gender: null, heightCm: 170, weightKg: 70, build: "balanced", measured: {}, unit: "cm" };

const KEY = "evo.fit";
const inRange = (n: unknown, [lo, hi]: readonly [number, number]) => typeof n === "number" && n >= lo && n <= hi;

export function loadProfile(): Profile {
  try {
    const p = JSON.parse(localStorage.getItem(KEY) ?? "null") as Partial<Profile> | null;
    if (!p) return DEFAULT_PROFILE;
    const measured = Object.fromEntries(MEASURES.flatMap((m) => (inRange(p.measured?.[m], MEASURE_LIMITS[m]) ? [[m, p.measured![m]]] : [])));
    return {
      gender: p.gender === "man" || p.gender === "woman" ? p.gender : null,
      heightCm: inRange(p.heightCm, LIMITS.height) ? p.heightCm! : DEFAULT_PROFILE.heightCm,
      weightKg: inRange(p.weightKg, LIMITS.weight) ? p.weightKg! : DEFAULT_PROFILE.weightKg,
      build: (["slim", "balanced", "athletic", "broad"] as const).find((b) => b === p.build) ?? "balanced",
      measured,
      unit: p.unit === "in" ? "in" : "cm",
    };
  } catch {
    return DEFAULT_PROFILE; // storage blocked or corrupted: start fresh
  }
}

export function saveProfile(p: Profile) {
  try { localStorage.setItem(KEY, JSON.stringify(p)); } catch {} // private mode / quota: the flow still works, it just is not remembered
}
export function deleteProfile() {
  try { localStorage.removeItem(KEY); } catch {}
}
