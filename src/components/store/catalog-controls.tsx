"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Sheet } from "@/components/ui/sheet";
import { FILTER_KEYS, PRICE_RANGES, SORTS } from "@/lib/catalog-query";

export type Facets = { sizes: string[]; colors: { name: string; hex: string }[] };

const chip =
  "eyebrow flex min-h-11 min-w-11 cursor-pointer items-center justify-center gap-2 border border-line px-3 has-checked:border-ink has-checked:bg-ink has-checked:text-paper has-focus-visible:outline-2 has-focus-visible:outline-offset-2";

export function CatalogControls({ facets, total }: { facets: Facets; total: number }) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const get = (k: string) => params.get(k) ?? "";

  const push = (next: URLSearchParams) => {
    next.delete("page");
    const qs = next.toString();
    router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
  };
  const set = (k: string, v: string) => {
    const next = new URLSearchParams(params);
    if (v) next.set(k, v);
    else next.delete(k);
    push(next);
  };
  const clear = () => {
    const next = new URLSearchParams(params);
    FILTER_KEYS.forEach((k) => next.delete(k));
    push(next);
  };

  const active = ["size", "color", "price", "stock"].filter((k) => params.has(k)).length;

  // Radio groups: "Any" option keeps single-select with a keyboard-reachable reset.
  const group = (key: string, label: string, options: { value: string; label: string; hex?: string }[]) => (
    <fieldset className="border-b border-line pb-6">
      <legend className="eyebrow mb-3">{label}</legend>
      <div className="flex flex-wrap gap-2">
        {[{ value: "", label: "Any" }, ...options].map((o) => (
          <label key={o.value} className={chip}>
            <input type="radio" name={key} value={o.value} defaultChecked={get(key) === o.value} onChange={() => set(key, o.value)} className="sr-only" />
            {o.hex && <span aria-hidden className="size-3 rounded-full border border-line" style={{ background: o.hex }} />}
            {o.label}
          </label>
        ))}
      </div>
    </fieldset>
  );

  return (
    <div className="flex items-center justify-between gap-4 border-y border-line px-gutter py-3 lg:px-10">
      <Sheet
        title="Filter"
        side="left"
        triggerClassName="eyebrow -ml-2 min-h-11 p-2"
        trigger={<>Filter{active > 0 && <span className="tabular-nums"> ({active})</span>}</>}
      >
        {/* key: remount on URL change so defaultChecked follows back/forward and "Clear all". */}
        <div key={params.toString()} className="flex flex-col gap-6">
          {group("size", "Size", facets.sizes.map((s) => ({ value: s, label: s })))}
          {group("color", "Colour", facets.colors.map((c) => ({ value: c.name.toLowerCase(), label: c.name, hex: c.hex })))}
          {group("price", "Price", PRICE_RANGES.map((r) => ({ value: r.value, label: r.label })))}
          <label className="flex min-h-11 cursor-pointer items-center gap-3 text-sm">
            <input type="checkbox" defaultChecked={get("stock") === "1"} onChange={(e) => set("stock", e.target.checked ? "1" : "")} className="size-4 accent-ink" />
            In stock only
          </label>
          <p className="text-sm text-muted" aria-live="polite">
            {total} {total === 1 ? "piece" : "pieces"}
          </p>
          {active > 0 && (
            <button type="button" onClick={clear} className="eyebrow self-start underline underline-offset-4">
              Clear all
            </button>
          )}
        </div>
      </Sheet>
      <p className="hidden text-sm text-muted sm:block" aria-hidden>
        {total} {total === 1 ? "piece" : "pieces"}
      </p>
      <label className="flex items-center gap-2">
        <span className="eyebrow text-muted">Sort</span>
        <select value={get("sort")} onChange={(e) => set("sort", e.target.value)} className="eyebrow min-h-11 cursor-pointer bg-transparent pr-1 focus:outline-none focus-visible:outline-2">
          {SORTS.map((s) => (
            <option key={s.value} value={s.value}>
              {s.label}
            </option>
          ))}
        </select>
      </label>
    </div>
  );
}
