import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { AdminHeader, DataTable } from "@/components/admin/ui";
import { Badge } from "@/components/ui/misc";
import { chartForSizes } from "@/lib/fit/chart";
import { listSizeGuides } from "@/server/data";
import { requireAdmin } from "@/server/auth/require-admin";

export const metadata: Metadata = { title: "Size guides" };

export default function SizeGuidesPage() {
  return (
    <>
      <AdminHeader eyebrow="Catalogue" title="Size guides" />
      <p className="max-w-2xl text-sm text-muted">
        &ldquo;Find my size&rdquo; appears on a product only when its guide has a fit chart covering every size the product sells.
      </p>
      <Suspense fallback={<p className="text-sm text-muted">Loading…</p>}>
        <List />
      </Suspense>
    </>
  );
}

async function List() {
  await requireAdmin(); // the layout gate does not stop this segment rendering
  await connection();
  return (
    <DataTable
      caption="Size guides"
      rows={await listSizeGuides()}
      rowKey={(g) => g.id}
      empty="No size guides yet."
      columns={[
        { header: "Guide", cell: (g) => <Link href={`/admin/size-guides/${g.id}`} className="font-semibold underline-offset-4 hover:underline">{g.name}</Link> },
        { header: "Sizes sold", cell: (g) => <span className="text-muted">{g.sizes.join(", ") || "—"}</span> },
        { header: "Products", cell: (g) => g.productCount, className: "text-right tabular-nums" },
        {
          header: "Find my size",
          cell: (g) => g.hasInvalidChart ? <Badge tone="sale">Invalid chart</Badge>
            : !g.fitChart ? <Badge tone="muted">No fit chart</Badge>
            : chartForSizes(g.fitChart, g.sizes) ? <Badge tone="ink">On</Badge>
            : <Badge tone="sale">Sizes missing</Badge>,
        },
      ]}
    />
  );
}
