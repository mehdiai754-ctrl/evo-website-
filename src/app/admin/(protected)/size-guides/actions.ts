"use server";
import { redirect } from "next/navigation";
import { requireAdmin } from "@/server/auth/require-admin";
import { fitChartSchema, requiredMeasures } from "@/lib/fit/chart";
import { CATEGORIES } from "@/lib/fit/config";
import { saveFitChart } from "@/server/data";
import { echo, failed, refreshStore, type FormState } from "../_lib/form";

// Fields: category, fit, stretch, `size` (one per row, in order) and `m:<size>:<measure>` in cm. intent=clear removes the chart.
export async function saveFitChartAction(_: FormState, fd: FormData): Promise<FormState> {
  const admin = await requireAdmin();
  const id = String(fd.get("id"));
  let chart = null;
  if (fd.get("intent") !== "clear") {
    const category = String(fd.get("category"));
    const need = (CATEGORIES as readonly string[]).includes(category) ? requiredMeasures(category as (typeof CATEGORIES)[number]) : [];
    const raw = {
      category, fit: fd.get("fit"), stretch: fd.get("stretch"),
      sizes: fd.getAll("size").map(String).map((size) => ({
        size,
        // Only the measurements this category uses are kept; an empty box is "missing", not 0.
        measures: Object.fromEntries(need.flatMap((m) => {
          const v = String(fd.get(`m:${size}:${m}`) ?? "").trim().replace(",", ".");
          return v ? [[m, Number(v)]] : [];
        })),
      })),
    };
    const p = fitChartSchema.safeParse(raw);
    if (!p.success) {
      const fieldErrors: Record<string, string> = {};
      for (const i of p.error.issues) {
        const [, row, , m] = i.path;
        const key = typeof row === "number" && m ? `m:${raw.sizes[row]?.size}:${String(m)}` : String(i.path[0] ?? "form");
        fieldErrors[key] ??= i.path.length > 3 && i.code !== "custom" ? `Enter a number between 1 and 300.` : i.message;
      }
      return { error: "Some measurements are missing or invalid.", fieldErrors, values: echo(fd) };
    }
    chart = p.data;
  }
  const r = await saveFitChart(id, chart, admin.id);
  if (!r.ok) return failed(fd, r.error);
  refreshStore();
  redirect(`/admin/size-guides/${id}?done=${chart ? "Fit chart saved." : "Fit chart removed."}`);
}
