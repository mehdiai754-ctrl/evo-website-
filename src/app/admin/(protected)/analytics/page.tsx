import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import { AdminHeader, DataTable, Kpi } from "@/components/admin/ui";
import { formatTND } from "@/lib/money";
import { getDashboardReport, getStoreAnalytics } from "@/server/data";
import { requireAdmin } from "@/server/auth/require-admin";

export const metadata: Metadata = { title: "Analytics" };

export default function AnalyticsPage() {
  return (
    <>
      <AdminHeader eyebrow="Reports" title="Analytics" />
      <p className="max-w-2xl text-sm text-muted">
        Source: <strong className="text-ink">store orders</strong> (cancelled orders excluded). Visitor numbers, traffic sources and conversion rate come from Google Analytics and are not shown here.
      </p>
      <Suspense fallback={<p className="text-sm text-muted">Loading…</p>}>
        <Figures />
      </Suspense>
    </>
  );
}

type Row = { key: string; salesMillimes: number; count: number };

async function Figures() {
  await requireAdmin(); // the layout gate does not stop this segment rendering
  await connection();
  const [a, r] = await Promise.all([getStoreAnalytics(), getDashboardReport()]);
  const table = (caption: string, rows: Row[], countLabel: string) => (
    <section aria-label={caption} className="flex flex-col gap-3">
      <h2 className="eyebrow">{caption}</h2>
      <DataTable caption={caption} rows={rows} rowKey={(x) => x.key} empty="No data yet." columns={[
        { header: "Name", cell: (x) => x.key },
        { header: countLabel, cell: (x) => x.count, className: "text-right tabular-nums" },
        { header: "Sales", cell: (x) => formatTND(x.salesMillimes), className: "text-right tabular-nums whitespace-nowrap" },
      ]} />
    </section>
  );
  return (
    <>
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Kpi label="Orders" value={a.orders} hint="Store data" />
        <Kpi label="Units sold" value={a.units} hint="Store data" />
        <Kpi label="Average order" value={formatTND(r.aovMillimes)} hint="Store data" />
        <Kpi label="Orders with a promo code" value={`${Math.round(a.couponOrderShare * 100)}%`} hint="Store data" />
      </div>
      <div className="grid gap-8 lg:grid-cols-2">
        {table("Sales by category", a.byCategory, "Units")}
      </div>
      {table("Sales by governorate", a.byGovernorate, "Orders")}
    </>
  );
}
