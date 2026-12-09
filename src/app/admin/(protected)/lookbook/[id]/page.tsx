import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { ActionForm } from "@/components/admin/action-form";
import { AdminHeader, Notice } from "@/components/admin/ui";
import { STATUS_OPTIONS } from "@/components/admin/options";
import { getAdminLookbook, listAdminProducts } from "@/server/data";
import { saveLookbookAction } from "../../collections/actions";
import { requireAdmin } from "@/server/auth/require-admin";

export const metadata: Metadata = { title: "Lookbook" };

export default function LookbookPage(props: PageProps<"/admin/lookbook/[id]">) {
  return (
    <Suspense fallback={<p className="text-sm text-muted">Loading…</p>}>
      <Detail {...props} />
    </Suspense>
  );
}

async function Detail({ params, searchParams }: PageProps<"/admin/lookbook/[id]">) {
  await requireAdmin(); // the layout gate does not stop this segment rendering
  await connection();
  const { id } = await params;
  const { done } = await searchParams;
  const l = id === "new" ? null : await getAdminLookbook(id);
  if (id !== "new" && !l) notFound();
  const products = await listAdminProducts();
  return (
    <>
      <Link href="/admin/lookbook" className="eyebrow text-muted hover:text-ink">← Lookbooks</Link>
      <AdminHeader eyebrow="Content" title={l?.title ?? "New lookbook"}>
        {l?.status === "published" && <Link href={`/lookbook/${l.slug}`} className="eyebrow underline underline-offset-4">View in store ↗</Link>}
      </AdminHeader>
      {typeof done === "string" && <Notice>{done}</Notice>}
      <ActionForm
        action={saveLookbookAction}
        submit={l ? "Save lookbook" : "Create lookbook"}
        fields={[
          { name: "id", label: "", type: "hidden", value: id },
          { name: "title", label: "Title", value: l?.title, required: true, maxLength: 120 },
          { name: "slug", label: "URL slug", value: l?.slug, maxLength: 80, hint: "Empty = made from the title." },
          { name: "kind", label: "Kind", type: "select", value: l?.kind ?? "lookbook", options: [
            { value: "lookbook", label: "Lookbook" }, { value: "campaign", label: "Campaign" }, { value: "editorial", label: "Editorial" }] },
          { name: "status", label: "Status", type: "select", value: l?.status ?? "draft", options: STATUS_OPTIONS },
          { name: "intro", label: "Intro", value: l?.intro, maxLength: 300, wide: true },
          { name: "body", label: "Body", type: "textarea", value: l?.body, maxLength: 4000, wide: true },
          { name: "productIds", label: "Shop the look", type: "checkboxes", value: l?.productIds ?? [], options: products.map((p) => ({ value: p.id, label: p.name })) },
        ]}
      />
      {l && <p className="text-sm text-muted">Images ({l.images.length}) are managed in the media library; uploads arrive with the backend (B3).</p>}
    </>
  );
}
