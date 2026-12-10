import { describe, expect, it } from "vitest";
import { chartForSizes, fitChartSchema, parseFitChart, type FitChart } from "@/lib/fit/chart";
import { estimateBody, recommend, type Body } from "@/lib/fit/engine";
import { MEASURES } from "@/lib/fit/config";

const tee = (fit: FitChart["fit"], chest: number[], stretch: FitChart["stretch"] = "none"): FitChart => ({
  category: "tee", fit, stretch,
  sizes: chest.map((c, i) => ({ size: ["XS", "S", "M", "L", "XL"][i], measures: { chest: c, shoulders: 42 + 2 * i } })),
});
const body: Body = { shoulders: 41, chest: 100, waist: 88, hips: 100, legLength: 79 };
const none: never[] = [];
const verdicts = (r: ReturnType<typeof recommend>) => Object.fromEntries(r.sizes.map((s) => [s.size, s.verdict]));

describe("estimateBody", () => {
  const base = { gender: "man" as const, heightCm: 175, weightKg: 75, build: "balanced" as const };
  it("lands near the reference body for the reference inputs", () => {
    const b = estimateBody(base);
    expect(b.chest).toBeCloseTo(100, 0);
    expect(b.waist).toBeCloseTo(88, 0);
    expect(b.legLength).toBeCloseTo(79, 0);
  });
  it("grows with weight and height, and with a broader build", () => {
    const heavy = estimateBody({ ...base, weightKg: 95 });
    const tall = estimateBody({ ...base, heightCm: 190 });
    const broad = estimateBody({ ...base, build: "broad" });
    const slim = estimateBody({ ...base, build: "slim" });
    expect(heavy.chest).toBeGreaterThan(estimateBody(base).chest);
    expect(heavy.waist).toBeGreaterThan(estimateBody(base).waist);
    expect(tall.legLength).toBeGreaterThan(estimateBody(base).legLength);
    expect(broad.chest).toBeGreaterThan(slim.chest);
  });
  it("returns every measurement for both avatar bases", () => {
    for (const gender of ["man", "woman"] as const) {
      const b = estimateBody({ ...base, gender });
      for (const m of MEASURES) expect(b[m]).toBeGreaterThan(0);
    }
  });
});

describe("recommend", () => {
  it("grades a regular tee from too small to runs large and picks one size", () => {
    const r = recommend({ body, estimated: none, chart: tee("regular", [96, 102, 108, 114, 120]) });
    expect(r.recommended).toBe("L");
    expect(verdicts(r)).toEqual({ XS: "too_small", S: "too_small", M: "runs_small", L: "recommended", XL: "runs_large" });
    expect(r.sizes.filter((s) => s.verdict === "recommended")).toHaveLength(1);
    expect(r.confidence).toBe("high");
  });

  it("explains each measurement as garment minus body", () => {
    const r = recommend({ body, estimated: none, chart: tee("regular", [96, 102, 108, 114, 120]) });
    const l = r.sizes.find((s) => s.size === "L")!;
    expect(l.measures.find((m) => m.measure === "chest")).toMatchObject({ ease: 14, position: "fits", target: [10, 18] });
    expect(l.measures.find((m) => m.measure === "shoulders")).toMatchObject({ ease: 7, position: "fits" });
  });

  it("never calls an oversized cut 'runs large' for its intended ease", () => {
    const r = recommend({ body, estimated: none, chart: tee("oversized", [112, 118, 124, 130, 136]) });
    // eases 12..36: S..L sit inside the oversized range, so they fit; only XL is past it.
    expect(r.recommended).not.toBeNull();
    expect(verdicts(r).S).not.toBe("runs_large");
    expect(verdicts(r).M).not.toBe("runs_large");
    expect(verdicts(r).L).not.toBe("runs_large");
    expect(r.sizes.filter((s) => s.verdict === "fits").length).toBeGreaterThan(0);
  });

  it("lets stretch fabric accept a closer size", () => {
    const chest = [96, 102, 108, 114, 120];
    const rigid = recommend({ body, estimated: none, chart: tee("regular", chest, "none") });
    const stretchy = recommend({ body, estimated: none, chart: tee("regular", chest, "high") });
    expect(verdicts(rigid).M).toBe("runs_small");
    expect(["fits", "recommended"]).toContain(verdicts(stretchy).M);
  });

  it("lets the critical measurements decide for pants (waist and hips)", () => {
    const pants: FitChart = {
      category: "pants", fit: "regular", stretch: "none",
      sizes: [[28, 72, 94], [30, 77, 99], [32, 82, 104], [34, 87, 109], [36, 92, 114]].map(([s, w, h]) => ({ size: String(s), measures: { waist: w, hips: h, legLength: 80 } })),
    };
    const r = recommend({ body, estimated: none, chart: pants });
    expect(verdicts(r)["30"]).toBe("too_small"); // waist 11 cm short, whatever the hips say
    expect(verdicts(r)["34"]).toBe("runs_small"); // waist 1 cm short of the target ease
    expect(r.recommended).toBe("36");
  });

  it("turns 'fits' into 'runs small' when a non-critical measurement is far too small", () => {
    const chart: FitChart = {
      category: "tee", fit: "regular", stretch: "none",
      sizes: [{ size: "S", measures: { chest: 114, shoulders: 36 } }, { size: "M", measures: { chest: 120, shoulders: 50 } }],
    };
    const r = recommend({ body, estimated: none, chart });
    const s = r.sizes.find((x) => x.size === "S")!;
    expect(s.measures.find((m) => m.measure === "chest")!.position).toBe("fits");
    expect(s.measures.find((m) => m.measure === "shoulders")!.position).toBe("too_small");
    expect(s.verdict).toBe("runs_small");
    expect(r.recommended).toBe("M");
  });

  it("lowers confidence when the critical measurements were estimated", () => {
    const chart = tee("regular", [96, 102, 108, 114, 120]);
    expect(recommend({ body, estimated: ["chest", "shoulders"], chart }).confidence).toBe("low");
    expect(recommend({ body, estimated: ["shoulders"], chart }).confidence).toBe("high");
  });

  it("recommends nothing when the body is outside the size range", () => {
    const r = recommend({ body: { ...body, chest: 140 }, estimated: none, chart: tee("regular", [96, 102, 108, 114, 120]) });
    expect(r.recommended).toBeNull();
    expect(r.confidence).toBe("low");
    expect(r.sizes.every((s) => s.verdict === "too_small")).toBe(true);
  });
});

describe("fit chart", () => {
  const good = tee("regular", [96, 102, 108]);
  it("accepts a complete chart and rejects missing critical measurements", () => {
    expect(fitChartSchema.safeParse(good).success).toBe(true);
    const missing = { ...good, sizes: [{ size: "S", measures: { chest: 100 } }] };
    expect(fitChartSchema.safeParse(missing).success).toBe(false);
    expect(fitChartSchema.safeParse({ ...good, sizes: [...good.sizes, good.sizes[0]] }).success).toBe(false);
  });
  it("hides the feature unless the chart covers every size sold", () => {
    expect(chartForSizes(good, ["XS", "S"])?.sizes.map((s) => s.size)).toEqual(["XS", "S"]);
    expect(chartForSizes(good, ["XS", "S", "XL"])).toBeNull();
    expect(chartForSizes(null, ["S"])).toBeNull();
  });
  it("treats stored garbage as no chart", () => {
    expect(parseFitChart({ category: "tee" })).toBeNull();
    expect(parseFitChart(null)).toBeNull();
    expect(parseFitChart(good)).toEqual(good);
  });
});
