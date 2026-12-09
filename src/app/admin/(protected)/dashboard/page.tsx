import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { AdminHeader, BarChart, DataTable, Kpi, PaymentBadge, shortDate, StatusBadge } from "@/components/admin/ui";
import { formatTND } from "@/lib/money";
import { getDashboardReport } from "@/server/data";
import { requireAdmin } from "@/server/auth/require-admin";

export const metadata: Metadata = { title: "Dashboard" };

export default function DashboardPage() {
  return (
    <>
      <AdminHeader eyebrow="Overview" title="Dashboard" />
      <Suspense fallback={<p className="text-sm text-muted">Loading…</p>}>
        <Dashboard />
      </Suspense>
    </>
  );
}

async function Dashboard() {
  await requireAdmin(); // the layout gate does not stop this segment rendering
  await connection(); // in-memory data changes between requests
  const r = await getDashboardReport();
  const section = "flex flex-col gap-4";
  const h2 = "eyebrow";

  return (
    <>
      <section aria-labelledby="money" className={section}>
        <h2 id="money" className={h2}>Money</h2>
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-3 xl:grid-cols-6">
          <Kpi label="Gross sales" value={formatTND(r.grossMillimes)} hint="Subtotals, cancelled excluded" />
          <Kpi label="Discounts" value={formatTND(r.discountsMillimes)} />
          <Kpi label="Refunds" value={formatTND(r.refundsMillimes)} />
          <Kpi label="Net revenue" value={formatTND(r.netMillimes)} hint="Collected payments − refunds" />
          <Kpi label="COD collected" value={formatTND(r.codCollectedMillimes)} />
          <Kpi label="COD uncollected" value={formatTND(r.codUncollectedMillimes)} hint="Still with customers or couriers" />
        </div>
      </section>

      <section aria-labelledby="orders" className={section}>
        <h2 id="orders" className={h2}>Orders</h2>
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
          <Kpi label="Orders" value={r.orders} />
          <Kpi label="Pending" value={<Link href="/admin/orders?status=pending_confirmation" className="underline underline-offset-4">{r.pending}</Link>} hint="Need a confirmation call" />
          <Kpi label="Completed" value={r.completed} hint="Delivered" />
          <Kpi label="Cancelled" value={r.cancelled} />
          <Kpi label="Average order" value={formatTND(r.aovMillimes)} />
        </div>
      </section>

      <section aria-labelledby="trend" className={section}>
        <h2 id="trend" className={h2}>Sales — last 14 days</h2>
        <BarChart
          label="Daily sales, last 14 days"
          data={r.trend.map((d) => ({ label: shortDate(d.date), value: d.totalMillimes, title: `${d.date}: ${formatTND(d.totalMillimes)} (${d.orders} orders)` }))}
        />
      </section>

      <div className="grid gap-8 xl:grid-cols-2">
        <section aria-labelledby="recent" className={section}>
          <div className="flex items-center justify-between">
            <h2 id="recent" className={h2}>Recent orders</h2>
            <Link href="/admin/orders" className="eyebrow text-muted hover:text-ink">All orders →</Link>
          </div>
          <DataTable
            caption="Recent orders"
            rows={r.recentOrders}
            rowKey={(o) => o.id}
            empty="No orders yet."
            columns={[
              { header: "Order", cell: (o) => <Link href={`/admin/orders/${o.id}`} className="font-semibold underline-offset-4 hover:underline">{o.reference}</Link> },
              { header: "Customer", cell: (o) => o.customerName },
              { header: "Status", cell: (o) => <StatusBadge status={o.fulfilmentStatus} /> },
              { header: "Payment", cell: (o) => <PaymentBadge status={o.paymentStatus} /> },
              { header: "Total", cell: (o) => formatTND(o.totalMillimes), className: "text-right tabular-nums" },
            ]}
          />
        </section>

        <section aria-labelledby="best" className={section}>
          <h2 id="best" className={h2}>Best sellers</h2>
          <DataTable
            caption="Best sellers by units"
            rows={r.bestSellers}
            rowKey={(b) => b.productId}
            empty="No sales yet."
            columns={[
              { header: "Product", cell: (b) => b.name },
              { header: "Units", cell: (b) => b.quantity, className: "text-right tabular-nums" },
            ]}
          />
        </section>

        <section aria-labelledby="low" className={section}>
          <h2 id="low" className={h2}>Low stock</h2>
          <DataTable
            caption="Low stock: variants at or below their threshold"
            rows={r.lowStock.slice(0, 8)}
            rowKey={(v) => v.sku}
            empty="Nothing is running low."
            columns={[
              { header: "Product", cell: (v) => v.productName },
              { header: "Variant", cell: (v) => v.label },
              { header: "SKU", cell: (v) => <span className="text-muted">{v.sku}</span> },
              { header: "Left", cell: (v) => <span className={v.stockOnHand === 0 ? "text-accent" : ""}>{v.stockOnHand}</span>, className: "text-right tabular-nums" },
            ]}
          />
          {r.lowStock.length > 8 && <p className="text-xs text-muted">+ {r.lowStock.length - 8} more variants</p>}
        </section>

        <section aria-labelledby="promos" className={section}>
          <div className="flex items-center justify-between">
            <h2 id="promos" className={h2}>Promo performance</h2>
            <Link href="/admin/promo-codes" className="eyebrow text-muted hover:text-ink">All codes →</Link>
          </div>
          <DataTable
            caption="Promo code performance"
            rows={r.promos}
            rowKey={(p) => p.code}
            empty="No promo codes."
            columns={[
              { header: "Code", cell: (p) => p.code },
              { header: "Uses", cell: (p) => p.uses, className: "text-right tabular-nums" },
              { header: "Discount given", cell: (p) => formatTND(p.discountMillimes), className: "text-right tabular-nums" },
              { header: "Revenue", cell: (p) => formatTND(p.revenueMillimes), className: "text-right tabular-nums" },
            ]}
          />
        </section>
      </div>
      <p className="text-xs text-muted">Figures come from the store&apos;s own orders. Updated {shortDate(new Date().toISOString())}.</p>
    </>
  );
}
