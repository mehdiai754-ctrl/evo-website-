import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { AdminHeader, DataTable } from "@/components/admin/ui";
import { ButtonLink } from "@/components/ui/button";
import { Badge } from "@/components/ui/misc";
import { listAdminCollections } from "@/server/data";
import { requireAdmin } from "@/server/auth/require-admin";

export const metadata: Metadata = { title: "Collections" };

export default function CollectionsPage() {
  return (
    <>
      <AdminHeader eyebrow="Catalogue" title="Collections">
        <ButtonLink href="/admin/collections/new">New collection</ButtonLink>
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
      caption="Collections"
      rows={await listAdminCollections()}
      rowKey={(c) => c.id}
      empty="No collections yet."
      columns={[
        { header: "Collection", cell: (c) => <Link href={`/admin/collections/${c.id}`} className="font-semibold underline-offset-4 hover:underline">{c.name}</Link> },
        { header: "URL", cell: (c) => <span className="text-muted">/collections/{c.slug}</span> },
        { header: "Products", cell: (c) => c.productIds.length, className: "text-right tabular-nums" },
        { header: "Status", cell: (c) => <Badge tone={c.status === "published" ? "ink" : "muted"}>{c.status}</Badge> },
      ]}
    />
  );
}
