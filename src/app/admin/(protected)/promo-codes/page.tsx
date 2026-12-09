import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { PromoStateBadge, promoValue, requestTime } from "@/components/admin/promo-bits";
import { AdminHeader, DataTable, dateTime } from "@/components/admin/ui";
import { ExportCsvButton } from "@/components/admin/export-csv";
import { ButtonLink } from "@/components/ui/button";
import { formatTND } from "@/lib/money";
import { getPromoStats, listPromoCodes } from "@/server/data";
import { togglePromoAction } from "./actions";
import { requireAdmin } from "@/server/auth/require-admin";

export const metadata: Metadata = { title: "Promo codes" };

export default function PromoCodesPage() {
  return (
    <>
      <AdminHeader eyebrow="Marketing" title="Promo codes">
        <ExportCsvButton />
        <ButtonLink href="/admin/promo-codes/new">New code</ButtonLink>
      </AdminHeader>
      <Suspense fallback={<p className="text-sm text-muted">Loading…</p>}>
        <PromoList />
      </Suspense>
    </>
  );
}

async function PromoList() {
  await requireAdmin(); // the layout gate does not stop this segment rendering
  const now = await requestTime();
  const codes = await listPromoCodes();
  const rows = await Promise.all(codes.map(async (c) => ({ c, s: await getPromoStats(c.code) })));
  return (
    <DataTable
      caption="Promo codes"
      rows={rows}
      rowKey={(r) => r.c.id}
      empty="No promo codes yet."
      columns={[
        { header: "Code", cell: ({ c }) => <Link href={`/admin/promo-codes/${c.id}`} className="font-semibold underline-offset-4 hover:underline">{c.code}</Link> },
        { header: "Offer", cell: ({ c }) => <><span className="block">{promoValue(c)}</span><span className="text-xs text-muted">{c.description}</span></> },
        { header: "Dates", cell: ({ c }) => <span className="whitespace-nowrap text-muted">{dateTime(c.startsAt)} → {c.endsAt ? dateTime(c.endsAt) : "no end"}</span> },
        { header: "Uses", cell: ({ c, s }) => <>{s.uses}{c.usageLimit !== null && <span className="text-muted"> / {c.usageLimit}</span>}</>, className: "text-right tabular-nums" },
        { header: "Discount given", cell: ({ s }) => formatTND(s.discountMillimes), className: "text-right tabular-nums whitespace-nowrap" },
        { header: "State", cell: ({ c }) => <PromoStateBadge code={c} now={now} /> },
        {
          header: "Active",
          cell: ({ c }) => (
            <form action={togglePromoAction}>
              <input type="hidden" name="id" value={c.id} />
              <input type="hidden" name="active" value={String(!c.active)} />
              <button type="submit" className="eyebrow underline underline-offset-4" aria-label={`${c.active ? "Deactivate" : "Activate"} ${c.code}`}>
                {c.active ? "Deactivate" : "Activate"}
              </button>
            </form>
          ),
        },
      ]}
    />
  );
}
