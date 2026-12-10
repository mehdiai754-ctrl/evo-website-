"use client";
import { useActionState, useState } from "react";
import { saveFitChartAction } from "@/app/admin/(protected)/size-guides/actions";
import { Notice } from "@/components/admin/ui";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/field";
import { requiredMeasures, type FitChart } from "@/lib/fit/chart";
import { CATEGORIES, FITS, STRETCHES, type Category, type Measure } from "@/lib/fit/config";

const LABEL: Record<Measure, string> = { shoulders: "Shoulders", chest: "Chest", waist: "Waist", hips: "Hips", legLength: "Inseam" };
const HOW: Record<Measure, string> = {
  shoulders: "seam to seam, flat",
  chest: "flat across ×2",
  waist: "flat across ×2",
  hips: "flat across ×2",
  legLength: "crotch to hem",
};

/** One row per size the guide's products sell; columns follow the category. All values are garment measurements in cm. */
export function FitChartForm({ id, sizes, chart }: { id: string; sizes: string[]; chart: FitChart | null }) {
  const [state, run, pending] = useActionState(saveFitChartAction, null);
  const sent = state?.values;
  const pick = (name: string, fallback: string) => sent?.[name]?.[0] ?? fallback;
  const [category, setCategory] = useState<Category>((pick("category", chart?.category ?? "tee")) as Category);
  const columns = requiredMeasures(category);
  const e = state?.fieldErrors ?? {};
  const initial = (size: string, m: Measure) => {
    const v = chart?.sizes.find((s) => s.size === size)?.measures[m];
    return pick(`m:${size}:${m}`, v == null ? "" : String(v));
  };

  if (!sizes.length) return <Notice>No product sells a size on this guide yet, so there is nothing to measure.</Notice>;

  return (
    <form action={run} noValidate className="flex max-w-4xl flex-col gap-6">
      {state?.error && <Notice tone="error">{state.error}</Notice>}
      <input type="hidden" name="id" value={id} />
      <div className="grid gap-5 sm:grid-cols-3">
        <Select label="Garment type" name="category" value={category} onChange={(ev) => setCategory(ev.target.value as Category)} error={e.category}>
          {CATEGORIES.map((c) => <option key={c} value={c}>{c[0].toUpperCase() + c.slice(1)}</option>)}
        </Select>
        <Select label="Intended fit" name="fit" defaultValue={pick("fit", chart?.fit ?? "regular")} error={e.fit}
          hint="Oversized cuts are judged against oversized ease, so they are not flagged as too big.">
          {FITS.map((f) => <option key={f} value={f}>{f[0].toUpperCase() + f.slice(1)}</option>)}
        </Select>
        <Select label="Fabric stretch" name="stretch" defaultValue={pick("stretch", chart?.stretch ?? "none")} error={e.stretch}>
          {STRETCHES.map((s) => <option key={s} value={s}>{s === "none" ? "None (rigid)" : s[0].toUpperCase() + s.slice(1)}</option>)}
        </Select>
      </div>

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
              <tr key={size} className="border-b border-line align-top">
                <th scope="row" className="py-3 pr-4 font-semibold">
                  {size}
                  <input type="hidden" name="size" value={size} />
                </th>
                {columns.map((m) => {
                  const name = `m:${size}:${m}`;
                  return (
                    <td key={m} className="py-2 pr-4">
                      <input
                        name={name} inputMode="decimal" defaultValue={initial(size, m)} aria-label={`${size} ${LABEL[m]} (cm)`}
                        aria-invalid={!!e[name] || undefined} aria-describedby={e[name] ? `${name}-error` : undefined}
                        className="min-h-11 w-24 border border-line bg-paper px-3 tabular-nums focus:border-ink focus:outline-none aria-invalid:border-accent"
                      />
                      {e[name] && <p id={`${name}-error`} className="mt-1 text-xs text-accent">{e[name]}</p>}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="flex flex-wrap gap-3">
        <Button type="submit" disabled={pending}>{pending ? "Saving…" : "Save fit chart"}</Button>
        {chart && (
          <Button type="submit" name="intent" value="clear" variant="outline" disabled={pending}>Remove fit chart</Button>
        )}
      </div>
    </form>
  );
}
