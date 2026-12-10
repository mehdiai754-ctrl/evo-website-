// Shared admin pieces (PLAN.md §12): page header, KPI tile, status badges, bar chart, DataTable, pagination.
import Link from "next/link";
import type { ReactNode } from "react";
import { Badge } from "@/components/ui/misc";
import { formatTND, type Millimes } from "@/lib/money";
import { STATUS_LABEL } from "@/server/services/orders";
import type { FulfilmentStatus, PaymentStatus } from "@/server/data/types";

export function AdminHeader({ title, eyebrow, children }: { title: string; eyebrow?: string; children?: ReactNode }) {
  return (
    <header className="flex flex-wrap items-end justify-between gap-4 border-b border-line pb-6">
      <div>
        {eyebrow && <p className="eyebrow text-muted">{eyebrow}</p>}
        <h1 className="display mt-1 text-5xl">{title}</h1>
      </div>
      {children && <div className="flex flex-wrap gap-3">{children}</div>}
    </header>
  );
}

export function Kpi({ label, value, hint }: { label: string; value: ReactNode; hint?: string }) {
  return (
    <div className="flex flex-col gap-2 border border-line p-5">
      <p className="eyebrow text-muted">{label}</p>
      <p className="text-2xl font-semibold tabular-nums">{value}</p>
      {hint && <p className="text-xs text-muted">{hint}</p>}
    </div>
  );
}

const fulfilmentTone: Record<FulfilmentStatus, "ink" | "outline" | "sale" | "muted"> = {
  pending_confirmation: "sale", confirmed: "outline", processing: "outline", shipped: "outline", delivered: "ink", cancelled: "muted", returned: "muted",
};
export const StatusBadge = ({ status }: { status: FulfilmentStatus }) => <Badge tone={fulfilmentTone[status]}>{STATUS_LABEL[status]}</Badge>;

const paymentLabel: Record<PaymentStatus, string> = {
  unpaid: "Unpaid", pending: "Pending", paid: "Paid", failed: "Failed", refunded: "Refunded", partially_refunded: "Part refunded",
};
export const PaymentBadge = ({ status }: { status: PaymentStatus }) => <Badge tone={status === "paid" ? "ink" : "muted"}>{paymentLabel[status]}</Badge>;

/** CSS bar chart: no chart library for one trend line (PLAN.md §12 left Recharts undecided). */
export function BarChart({ data, label }: { data: { label: string; value: Millimes; title: string }[]; label: string }) {
  const max = Math.max(1, ...data.map((d) => d.value));
  return (
    <figure>
      <div role="img" aria-label={label} className="flex h-48 items-end gap-1">
        {data.map((d) => (
          <div key={d.label} title={d.title} className="flex h-full flex-1 flex-col justify-end">
            <div className="min-h-px bg-ink" style={{ height: `${(d.value / max) * 100}%` }} />
          </div>
        ))}
      </div>
      <figcaption className="mt-2 flex justify-between text-xs text-muted tabular-nums">
        <span>{data[0]?.label}</span>
        <span>{data.at(-1)?.label}</span>
      </figcaption>
      <table className="sr-only">
        <caption>{label}</caption>
        <tbody>
          {data.map((d) => (
            <tr key={d.label}><th scope="row">{d.label}</th><td>{formatTND(d.value)}</td></tr>
          ))}
        </tbody>
      </table>
    </figure>
  );
}

export interface Column<T> { header: string; cell: (row: T) => ReactNode; className?: string }

export function DataTable<T>({ rows, columns, rowKey, empty, caption }: { rows: T[]; columns: Column<T>[]; rowKey: (row: T) => string; empty: string; caption: string }) {
  if (!rows.length) return <p className="border border-line p-8 text-center text-sm text-muted">{empty}</p>;
  return (
    // Below md each row stacks into a card; ::before shows the column name (first column is the card title).
    <div className="md:overflow-x-auto md:border md:border-line">
      <table className="w-full text-left text-sm md:min-w-[40rem]">
        <caption className="sr-only">{caption}</caption>
        <thead className="bg-stone max-md:sr-only">
          <tr>
            {columns.map((c) => (
              <th key={c.header} scope="col" className={`eyebrow px-4 py-3 font-semibold ${c.className ?? ""}`}>{c.header}</th>
            ))}
          </tr>
        </thead>
        <tbody className="max-md:flex max-md:flex-col max-md:gap-3">
          {rows.map((r) => (
            <tr key={rowKey(r)} className="border-line max-md:flex max-md:flex-col max-md:gap-2 max-md:border max-md:p-4 md:border-t">
              {columns.map((c, i) => (
                <td
                  key={c.header}
                  data-label={c.header}
                  className={`px-4 py-3 align-middle max-md:p-0 ${i === 0 ? "max-md:font-semibold" : "max-md:flex max-md:items-baseline max-md:justify-between max-md:gap-4 max-md:text-right max-md:before:eyebrow max-md:before:text-left max-md:before:text-muted max-md:before:content-[attr(data-label)]"} ${c.className ?? ""}`}
                >
                  <div>{c.cell(r)}</div>
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function Pagination({ page, pages, href }: { page: number; pages: number; href: (page: number) => string }) {
  if (pages <= 1) return null;
  const link = "eyebrow border border-line px-4 py-2 hover:border-ink";
  return (
    <nav aria-label="Pagination" className="flex items-center justify-between gap-4 text-sm">
      {page > 1 ? <Link className={link} href={href(page - 1)}>← Previous</Link> : <span />}
      <span className="text-muted tabular-nums">Page {page} of {pages}</span>
      {page < pages ? <Link className={link} href={href(page + 1)}>Next →</Link> : <span />}
    </nav>
  );
}

export const shortDate = (iso: string) => new Date(iso).toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric", timeZone: "Africa/Tunis" });
export const dateTime = (iso: string) => new Date(iso).toLocaleString("en-GB", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Africa/Tunis" });

export function Notice({ tone = "info", children }: { tone?: "info" | "error"; children: ReactNode }) {
  return <p role={tone === "error" ? "alert" : "status"} className={`border p-4 text-sm ${tone === "error" ? "border-accent text-accent" : "border-ink"}`}>{children}</p>;
}
