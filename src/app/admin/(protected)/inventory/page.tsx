import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { ActionForm } from "@/components/admin/action-form";
import { AdminHeader, DataTable, dateTime, Notice } from "@/components/admin/ui";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/field";
import { Badge } from "@/components/ui/misc";
import { listInventory, listMovements, type MovementReason } from "@/server/data";
import { adjustStockAction } from "./actions";
import { requireAdmin } from "@/server/auth/require-admin";

export const metadata: Metadata = { title: "Inventory" };

const one = (v: string | string[] | undefined) => (typeof v === "string" ? v : undefined);
const REASON: Record<MovementReason, string> = {
  opening: "Opening stock", order: "Order", order_cancel: "Order cancelled", restock: "Restock", adjustment: "Adjustment", return: "Return", correction: "Correction",
};

export default function InventoryPage(props: PageProps<"/admin/inventory">) {
  return (
    <>
      <AdminHeader eyebrow="Catalogue" title="Inventory" />
      <Suspense fallback={<p className="text-sm text-muted">Loading…</p>}>
        <Inventory {...props} />
      </Suspense>
    </>
  );
}

async function Inventory({ searchParams }: PageProps<"/admin/inventory">) {
  await requireAdmin(); // the layout gate does not stop this segment rendering
  await connection();
  const sp = await searchParams;
  const q = one(sp.q)?.slice(0, 80) ?? "";
  const [all, stock, ledger] = await Promise.all([listInventory(), listInventory(q || undefined), listMovements({ q: q || undefined })]);
  const selected = one(sp.variant) ?? all[0]?.variant.id;

  return (
    <>
      <section aria-labelledby="adjust" className="flex flex-col gap-4 border border-line p-5">
        <h2 id="adjust" className="eyebrow">Adjust stock</h2>
        <p className="text-sm text-muted">Positive to add, negative to remove. Every change is recorded in the movement ledger below.</p>
        {one(sp.done) && <Notice>{one(sp.done)}</Notice>}
        <ActionForm
          key={selected}
          action={adjustStockAction}
          submit="Record movement"
          fields={[
            { name: "variantId", label: "Variant", type: "select", value: selected, wide: true,
              options: all.map(({ product, variant: v }) => ({ value: v.id, label: `${product.name} — ${v.colorName} / ${v.size} (${v.sku}) · ${v.stockOnHand} in stock` })) },
            { name: "delta", label: "Change (units)", type: "number", step: "1", required: true, hint: "e.g. 12 or -2" },
            { name: "reason", label: "Reason", type: "select", value: "restock", options: (["restock", "adjustment", "return", "correction"] as const).map((r) => ({ value: r, label: REASON[r] })) },
            { name: "note", label: "Note (optional)", maxLength: 200, wide: true },
          ]}
        />
      </section>

      <form className="flex flex-wrap items-end gap-3" role="search">
        <div className="min-w-60 flex-1"><Input label="Search" name="q" defaultValue={q} placeholder="Product or SKU" /></div>
        <Button type="submit" variant="outline">Apply</Button>
      </form>

      <section aria-labelledby="levels" className="flex flex-col gap-4">
        <h2 id="levels" className="eyebrow">Stock levels</h2>
        <DataTable
          caption="Stock levels"
          rows={stock}
          rowKey={(r) => r.variant.id}
          empty="No variants match."
          columns={[
            { header: "Product", cell: ({ product }) => <Link href={`/admin/products/${product.id}`} className="underline-offset-4 hover:underline">{product.name}</Link> },
            { header: "Variant", cell: ({ variant: v }) => `${v.colorName} / ${v.size}` },
            { header: "SKU", cell: ({ variant: v }) => <span className="font-mono text-xs">{v.sku}</span> },
            { header: "In stock", cell: ({ variant: v }) => v.stockOnHand <= v.lowStockThreshold ? <Badge tone="sale">{v.stockOnHand}</Badge> : v.stockOnHand, className: "text-right tabular-nums" },
            { header: "", cell: ({ variant: v }) => <Link href={`/admin/inventory?variant=${v.id}#adjust`} className="eyebrow underline underline-offset-4" aria-label={`Adjust ${v.sku}`}>Adjust</Link> },
          ]}
        />
      </section>

      <section aria-labelledby="ledger" className="flex flex-col gap-4">
        <h2 id="ledger" className="eyebrow">Movement ledger (latest 50)</h2>
        <DataTable
          caption="Movement ledger"
          rows={ledger}
          rowKey={(m) => m.id}
          empty="No movements yet."
          columns={[
            { header: "When", cell: (m) => <span className="whitespace-nowrap text-muted">{dateTime(m.at)}</span> },
            { header: "SKU", cell: (m) => <><span className="block font-mono text-xs">{m.sku}</span><span className="text-xs text-muted">{m.productName}</span></> },
            { header: "Change", cell: (m) => (m.delta > 0 ? `+${m.delta}` : m.delta), className: "text-right tabular-nums" },
            { header: "After", cell: (m) => m.stockAfter, className: "text-right tabular-nums" },
            { header: "Reason", cell: (m) => REASON[m.reason] },
            { header: "Note", cell: (m) => <span className="text-muted">{m.note}</span> },
          ]}
        />
      </section>
    </>
  );
}
