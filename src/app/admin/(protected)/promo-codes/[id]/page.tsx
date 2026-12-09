import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { PromoStateBadge, promoValue, requestTime } from "@/components/admin/promo-bits";
import { PromoForm } from "@/components/admin/promo-form";
import { AdminHeader, DataTable, dateTime, Kpi, Notice, StatusBadge } from "@/components/admin/ui";
import { Button } from "@/components/ui/button";
import { formatTND } from "@/lib/money";
import { getPromoCodeById, getPromoStats, listOrdersWithCode } from "@/server/data";
import { duplicatePromoAction, togglePromoAction } from "../actions";
import { requireAdmin } from "@/server/auth/require-admin";

export const metadata: Metadata = { title: "Promo code" };

export default function PromoCodePage(props: PageProps<"/admin/promo-codes/[id]">) {
  return (
    <Suspense fallback={<p className="text-sm text-muted">Loading…</p>}>
      <PromoDetail {...props} />
    </Suspense>
  );
}

async function PromoDetail({ params, searchParams }: PageProps<"/admin/promo-codes/[id]">) {
  await requireAdmin(); // the layout gate does not stop this segment rendering
  const { id } = await params;
  const { done } = await searchParams;
  const now = await requestTime();
  const code = await getPromoCodeById(id);
  if (!code) notFound();
  const [stats, orders] = await Promise.all([getPromoStats(code.code), listOrdersWithCode(code.code)]);

  return (
    <>
      <Link href="/admin/promo-codes" className="eyebrow text-muted hover:text-ink">← Promo codes</Link>
      <AdminHeader eyebrow={promoValue(code)} title={code.code}>
        <PromoStateBadge code={code} now={now} />
        <form action={togglePromoAction}>
          <input type="hidden" name="id" value={code.id} />
          <input type="hidden" name="active" value={String(!code.active)} />
          <Button type="submit" variant="outline">{code.active ? "Deactivate" : "Activate"}</Button>
        </form>
        <form action={duplicatePromoAction}>
          <input type="hidden" name="id" value={code.id} />
          <Button type="submit" variant="outline">Duplicate</Button>
        </form>
      </AdminHeader>
      {typeof done === "string" && <Notice>{done}</Notice>}

      <section aria-labelledby="perf" className="flex flex-col gap-4">
        <h2 id="perf" className="eyebrow">Performance</h2>
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <Kpi label="Uses" value={<>{stats.uses}{code.usageLimit !== null && <span className="text-base text-muted"> / {code.usageLimit}</span>}</>} hint="Non-cancelled orders" />
          <Kpi label="Discount given" value={formatTND(stats.discountMillimes)} />
          <Kpi label="Revenue with code" value={formatTND(stats.revenueMillimes)} />
          <Kpi label="Average order" value={formatTND(stats.uses ? Math.round(stats.revenueMillimes / stats.uses) : 0)} />
        </div>
        <DataTable
          caption={`Orders using ${code.code}`}
          rows={orders}
          rowKey={(o) => o.id}
          empty="No orders have used this code yet."
          columns={[
            { header: "Order", cell: (o) => <Link href={`/admin/orders/${o.id}`} className="font-semibold underline-offset-4 hover:underline">{o.reference}</Link> },
            { header: "Placed", cell: (o) => <span className="text-muted">{dateTime(o.placedAt)}</span> },
            { header: "Status", cell: (o) => <StatusBadge status={o.fulfilmentStatus} /> },
            { header: "Discount", cell: (o) => formatTND(o.discountMillimes), className: "text-right tabular-nums" },
            { header: "Total", cell: (o) => formatTND(o.totalMillimes), className: "text-right tabular-nums" },
          ]}
        />
      </section>

      <section aria-labelledby="edit" className="flex flex-col gap-4 border-t border-line pt-8">
        <h2 id="edit" className="eyebrow">Edit</h2>
        <PromoForm key={JSON.stringify(code)} code={code} />
      </section>
    </>
  );
}
