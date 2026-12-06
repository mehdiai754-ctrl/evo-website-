import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { AdminHeader, DataTable, dateTime, Pagination, PaymentBadge, StatusBadge } from "@/components/admin/ui";
import { Button, ButtonLink } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/field";
import { formatTND } from "@/lib/money";
import { formatTnPhone } from "@/lib/phone";
import { listOrders, type FulfilmentStatus } from "@/server/data";
import { STATUS_LABEL } from "@/server/services/orders";

export const metadata: Metadata = { title: "Orders" };

const PER_PAGE = 20;
const one = (v: string | string[] | undefined) => (typeof v === "string" ? v : undefined);

export default function OrdersPage(props: PageProps<"/admin/orders">) {
  return (
    <>
      <AdminHeader eyebrow="Sales" title="Orders" />
      <Suspense fallback={<p className="text-sm text-muted">Loading…</p>}>
        <Orders {...props} />
      </Suspense>
    </>
  );
}

async function Orders({ searchParams }: PageProps<"/admin/orders">) {
  const sp = await searchParams;
  const q = one(sp.q)?.slice(0, 80) ?? "";
  const status = Object.hasOwn(STATUS_LABEL, one(sp.status) ?? "") ? (one(sp.status) as FulfilmentStatus) : undefined;
  const method = one(sp.method) === "cod" || one(sp.method) === "konnect" ? (one(sp.method) as "cod" | "konnect") : undefined;
  const all = await listOrders({ q: q || undefined, status, paymentMethod: method });
  const pages = Math.max(1, Math.ceil(all.length / PER_PAGE));
  const page = Math.min(pages, Math.max(1, Number(one(sp.page)) || 1));
  const rows = all.slice((page - 1) * PER_PAGE, page * PER_PAGE);
  const href = (p: number) => `/admin/orders?${new URLSearchParams({ ...(q && { q }), ...(status && { status }), ...(method && { method }), page: String(p) })}`;

  return (
    <>
      <form role="search" aria-label="Filter orders" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-[2fr_1fr_1fr_auto_auto] lg:items-end">
        <Input label="Search" name="q" defaultValue={q} placeholder="Reference, name or phone" />
        <Select label="Status" name="status" defaultValue={status ?? ""}>
          <option value="">All statuses</option>
          {Object.entries(STATUS_LABEL).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
        </Select>
        <Select label="Payment" name="method" defaultValue={method ?? ""}>
          <option value="">All methods</option>
          <option value="cod">Cash on delivery</option>
          <option value="konnect">Konnect</option>
        </Select>
        <Button type="submit">Apply</Button>
        <ButtonLink href="/admin/orders" variant="outline">Reset</ButtonLink>
      </form>
      <p className="text-sm text-muted" role="status">{all.length} {all.length === 1 ? "order" : "orders"}</p>
      <DataTable
        caption="Orders"
        rows={rows}
        rowKey={(o) => o.id}
        empty="No orders match these filters."
        columns={[
          { header: "Order", cell: (o) => <Link href={`/admin/orders/${o.id}`} className="font-semibold underline-offset-4 hover:underline">{o.reference}</Link> },
          { header: "Placed", cell: (o) => <span className="whitespace-nowrap text-muted">{dateTime(o.placedAt)}</span> },
          { header: "Customer", cell: (o) => <><span className="block">{o.customerName}</span><span className="text-xs text-muted">{formatTnPhone(o.phone)} · {o.city}</span></> },
          { header: "Status", cell: (o) => <StatusBadge status={o.fulfilmentStatus} /> },
          { header: "Payment", cell: (o) => <span className="flex flex-col items-start gap-1"><PaymentBadge status={o.paymentStatus} /><span className="text-xs text-muted uppercase">{o.paymentMethod}</span></span> },
          { header: "Total", cell: (o) => formatTND(o.totalMillimes), className: "text-right tabular-nums whitespace-nowrap" },
        ]}
      />
      <Pagination page={page} pages={pages} href={href} />
    </>
  );
}
