import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { AdminHeader, DataTable } from "@/components/admin/ui";
import { Button, ButtonLink } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/field";
import { Badge, Price } from "@/components/ui/misc";
import { missingFitSizes } from "@/lib/fit/chart";
import { listAdminProducts, type Status } from "@/server/data";
import { requireAdmin } from "@/server/auth/require-admin";

export const metadata: Metadata = { title: "Products" };

const one = (v: string | string[] | undefined) => (typeof v === "string" ? v : undefined);
const STATUS = ["draft", "published", "archived"] as const;

export default function ProductsPage(props: PageProps<"/admin/products">) {
  return (
    <>
      <AdminHeader eyebrow="Catalogue" title="Products">
        <ButtonLink href="/admin/products/new">New product</ButtonLink>
      </AdminHeader>
      <Suspense fallback={<p className="text-sm text-muted">Loading…</p>}>
        <Products {...props} />
      </Suspense>
    </>
  );
}

async function Products({ searchParams }: PageProps<"/admin/products">) {
  await requireAdmin(); // the layout gate does not stop this segment rendering
  await connection();
  const sp = await searchParams;
  const q = one(sp.q)?.slice(0, 80) ?? "";
  const status = STATUS.find((s) => s === one(sp.status)) as Status | undefined;
  const rows = await listAdminProducts({ q: q || undefined, status });
  return (
    <>
      <form className="flex flex-wrap items-end gap-3" role="search">
        <div className="min-w-60 flex-1"><Input label="Search" name="q" defaultValue={q} placeholder="Name or SKU" /></div>
        <div className="w-48">
          <Select label="Status" name="status" defaultValue={status ?? ""}>
            <option value="">All</option>
            {STATUS.map((s) => <option key={s} value={s}>{s[0].toUpperCase() + s.slice(1)}</option>)}
          </Select>
        </div>
        <Button type="submit" variant="outline">Apply</Button>
      </form>
      <p role="status" className="text-sm text-muted">{rows.length} product{rows.length === 1 ? "" : "s"}</p>
      <DataTable
        caption="Products"
        rows={rows}
        rowKey={(p) => p.id}
        empty="No products match."
        columns={[
          { header: "Product", cell: (p) => <Link href={`/admin/products/${p.id}`} className="font-semibold underline-offset-4 hover:underline">{p.name}</Link> },
          { header: "Category", cell: (p) => p.category },
          { header: "Price", cell: (p) => <Price millimes={p.priceMillimes} saleMillimes={p.salePriceMillimes} />, className: "whitespace-nowrap" },
          { header: "Variants", cell: (p) => p.variants.length, className: "text-right tabular-nums" },
          { header: "Stock", cell: (p) => p.variants.reduce((n, v) => n + v.stockOnHand, 0), className: "text-right tabular-nums" },
          { header: "Status", cell: (p) => (
            <span className="flex flex-wrap gap-2">
              <Badge tone={p.status === "published" ? "ink" : "muted"}>{p.status}</Badge>
              {!!missingFitSizes(p.fitChart, [...new Set(p.variants.filter((v) => v.active).map((v) => v.size))])?.length && <Badge tone="muted">Fit chart missing</Badge>}
            </span>
          ) },
        ]}
      />
    </>
  );
}
