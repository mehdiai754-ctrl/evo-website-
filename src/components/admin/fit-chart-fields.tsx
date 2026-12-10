"use client";
import { Select } from "@/components/ui/field";
import { requiredMeasures, type FitInputs } from "@/lib/fit/chart";
import { CATEGORIES, FITS, MEASURE_LABEL as LABEL, STRETCHES, type Measure } from "@/lib/fit/config";
const HOW: Record<Measure, string> = {
  shoulders: "seam to seam, flat",
  chest: "flat across ×2",
  waist: "flat across ×2",
  hips: "flat across ×2",
  legLength: "crotch to hem",
};
const cap = (s: string) => s[0].toUpperCase() + s.slice(1);
const bad = (v: string) => { const n = Number(v.trim().replace(",", ".")); return v.trim() !== "" && !(n > 0 && n <= 300); };

/** Find my size measurements (B9), one row per size the product sells. Controlled: the product form owns the state and posts it as JSON. */
export function FitChartFields({ sizes, value, onChange, error }: { sizes: string[]; value: FitInputs; onChange: (v: FitInputs) => void; error?: string }) {
  const set = (patch: Partial<FitInputs>) => onChange({ ...value, ...patch });
  const columns = value.category === "none" ? [] : requiredMeasures(value.category);
  return (
    <>
      <div className="grid gap-5 sm:grid-cols-3">
        <Select label="Garment type" value={value.category} onChange={(ev) => set({ category: ev.target.value as FitInputs["category"] })}>
          {CATEGORIES.map((c) => <option key={c} value={c}>{cap(c)}</option>)}
          <option value="none">None (no Find my size)</option>
        </Select>
        {value.category !== "none" && (
          <>
            <Select label="Intended fit" value={value.fit} onChange={(ev) => set({ fit: ev.target.value as FitInputs["fit"] })}
              hint="Oversized cuts are judged against oversized ease, so they are not flagged as too big.">
              {FITS.map((f) => <option key={f} value={f}>{cap(f)}</option>)}
            </Select>
            <Select label="Fabric stretch" value={value.stretch} onChange={(ev) => set({ stretch: ev.target.value as FitInputs["stretch"] })}>
              {STRETCHES.map((s) => <option key={s} value={s}>{s === "none" ? "None (rigid)" : cap(s)}</option>)}
            </Select>
          </>
        )}
      </div>
      {error && <p role="alert" className="text-sm text-accent">Measurements must be numbers between 1 and 300 cm.</p>}
      {value.category !== "none" && (sizes.length ? (
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <caption className="eyebrow mb-3 text-left">Garment measurements (cm)</caption>
            <thead>
              <tr className="border-b border-line text-left">
                <th scope="col" className="py-2 pr-4">Size</th>
                {columns.map((m) => (
                  <th key={m} scope="col" className="py-2 pr-4 font-normal">
                    <span className="font-semibold">{LABEL[m]}</span> <span className="text-muted">({HOW[m]})</span>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {sizes.map((size) => (
                <tr key={size} className="border-b border-line">
                  <th scope="row" className="py-3 pr-4 font-semibold">{size}</th>
                  {columns.map((m) => {
                    const key = `${size}:${m}`;
                    const v = value.cells[key] ?? "";
                    return (
                      <td key={m} className="py-2 pr-4">
                        <input
                          inputMode="decimal" value={v} aria-label={`${size} ${LABEL[m]} (cm)`} aria-invalid={bad(v) || undefined}
                          onChange={(ev) => set({ cells: { ...value.cells, [key]: ev.target.value } })}
                          className="min-h-11 w-24 border border-line bg-paper px-3 tabular-nums focus:border-ink focus:outline-none aria-invalid:border-accent"
                        />
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : <p className="text-sm text-muted">Add a size to a variant to enter its measurements.</p>)}
    </>
  );
}
