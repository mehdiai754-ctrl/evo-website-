import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { ActionForm } from "@/components/admin/action-form";
import { AdminHeader, Notice } from "@/components/admin/ui";
import { STATUS_OPTIONS } from "@/components/admin/options";
import { getAdminCollection, listAdminProducts } from "@/server/data";
import { saveCollectionAction } from "../actions";
import { requireAdmin } from "@/server/auth/require-admin";

export const metadata: Metadata = { title: "Collection" };

export default function CollectionPage(props: PageProps<"/admin/collections/[id]">) {
  return (
    <Suspense fallback={<p className="text-sm text-muted">Loading…</p>}>
      <Detail {...props} />
    </Suspense>
  );
}

async function Detail({ params, searchParams }: PageProps<"/admin/collections/[id]">) {
  await requireAdmin(); // the layout gate does not stop this segment rendering
  await connection();
  const { id } = await params;
  const { done } = await searchParams;
  const c = id === "new" ? null : await getAdminCollection(id);
  if (id !== "new" && !c) notFound();
  const products = await listAdminProducts();
  return (
    <>
      <Link href="/admin/collections" className="eyebrow text-muted hover:text-ink">← Collections</Link>
      <AdminHeader eyebrow="Catalogue" title={c?.name ?? "New collection"}>
        {c?.status === "published" && <Link href={`/collections/${c.slug}`} className="eyebrow underline underline-offset-4">View in store ↗</Link>}
      </AdminHeader>
      {typeof done === "string" && <Notice>{done}</Notice>}
      <ActionForm
        action={saveCollectionAction}
        submit={c ? "Save collection" : "Create collection"}
        fields={[
          { name: "id", label: "", type: "hidden", value: id },
          { name: "name", label: "Name", value: c?.name, required: true, maxLength: 80 },
          { name: "slug", label: "URL slug", value: c?.slug, maxLength: 80, hint: "Empty = made from the name." },
          { name: "description", label: "Description", type: "textarea", value: c?.description, maxLength: 500, wide: true },
          { name: "status", label: "Status", type: "select", value: c?.status ?? "draft", options: STATUS_OPTIONS },
          { name: "productIds", label: "Products", type: "checkboxes", value: c?.productIds ?? [], options: products.map((p) => ({ value: p.id, label: p.name })) },
        ]}
      />
    </>
  );
}
