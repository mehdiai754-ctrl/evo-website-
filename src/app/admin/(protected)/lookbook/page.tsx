import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { AdminHeader, DataTable, shortDate } from "@/components/admin/ui";
import { ButtonLink } from "@/components/ui/button";
import { Badge } from "@/components/ui/misc";
import { listAdminLookbooks } from "@/server/data";
import { requireAdmin } from "@/server/auth/require-admin";

export const metadata: Metadata = { title: "Lookbooks & campaigns" };

export default function LookbooksPage() {
  return (
    <>
      <AdminHeader eyebrow="Content" title="Lookbooks & campaigns">
        <ButtonLink href="/admin/lookbook/new">New lookbook</ButtonLink>
      </AdminHeader>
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
      caption="Lookbooks and campaigns"
      rows={await listAdminLookbooks()}
      rowKey={(l) => l.id}
      empty="No lookbooks yet."
      columns={[
        { header: "Title", cell: (l) => <Link href={`/admin/lookbook/${l.id}`} className="font-semibold underline-offset-4 hover:underline">{l.title}</Link> },
        { header: "Kind", cell: (l) => <span className="capitalize">{l.kind}</span> },
        { header: "Published", cell: (l) => <span className="whitespace-nowrap text-muted">{shortDate(l.publishedAt)}</span> },
        { header: "Images", cell: (l) => l.images.length, className: "text-right tabular-nums" },
        { header: "Status", cell: (l) => <Badge tone={l.status === "published" ? "ink" : "muted"}>{l.status}</Badge> },
      ]}
    />
  );
}
