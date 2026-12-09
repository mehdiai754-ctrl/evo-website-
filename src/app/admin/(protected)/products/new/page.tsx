import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { ProductForm } from "@/components/admin/product-form";
import { AdminHeader } from "@/components/admin/ui";
import { listAdminCollections, listCategories } from "@/server/data";
import { requireAdmin } from "@/server/auth/require-admin";

export const metadata: Metadata = { title: "New product" };

export default function NewProductPage() {
  return (
    <>
      <Link href="/admin/products" className="eyebrow text-muted hover:text-ink">← Products</Link>
      <AdminHeader eyebrow="Catalogue" title="New product" />
      <Suspense fallback={<p className="text-sm text-muted">Loading…</p>}>
        <Form />
      </Suspense>
    </>
  );
}

async function Form() {
  await requireAdmin(); // the layout gate does not stop this segment rendering
  await connection();
  const [categories, collections] = await Promise.all([listCategories(), listAdminCollections()]);
  return <ProductForm categories={categories} collections={collections.map(({ id, name }) => ({ id, name }))} />;
}
