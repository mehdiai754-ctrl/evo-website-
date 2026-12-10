import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { ProductForm } from "@/components/admin/product-form";
import { AdminHeader, Notice } from "@/components/admin/ui";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/misc";
import { missingFitSizes } from "@/lib/fit/chart";
import { collectionIdsFor, getAdminProduct, listAdminCollections, listCategories } from "@/server/data";
import { duplicateProductAction, setProductStatusAction } from "../actions";
import { requireAdmin } from "@/server/auth/require-admin";

export const metadata: Metadata = { title: "Product" };

export default function ProductPage(props: PageProps<"/admin/products/[id]">) {
  return (
    <Suspense fallback={<p className="text-sm text-muted">Loading…</p>}>
      <Detail {...props} />
    </Suspense>
  );
}

const one = (v: string | string[] | undefined) => (typeof v === "string" ? v : undefined);

async function Detail({ params, searchParams }: PageProps<"/admin/products/[id]">) {
  await requireAdmin(); // the layout gate does not stop this segment rendering
  await connection();
  const { id } = await params;
  const sp = await searchParams;
  const product = await getAdminProduct(id);
  if (!product) notFound();
  const [categories, collections, collectionIds] = await Promise.all([listCategories(), listAdminCollections(), collectionIdsFor(id)]);
  const missingFit = missingFitSizes(product.fitChart, [...new Set(product.variants.filter((v) => v.active).map((v) => v.size))]);
  const next = product.status === "published" ? "draft" : "published";

  return (
    <>
      <Link href="/admin/products" className="eyebrow text-muted hover:text-ink">← Products</Link>
      <AdminHeader eyebrow={product.category} title={product.name}>
        <Badge tone={product.status === "published" ? "ink" : "muted"}>{product.status}</Badge>
        {product.status === "published" && <Link href={`/products/${product.slug}`} className="eyebrow self-center underline underline-offset-4">View in store ↗</Link>}
        <form action={setProductStatusAction}>
          <input type="hidden" name="id" value={product.id} />
          <input type="hidden" name="status" value={next} />
          <Button type="submit" variant="outline">{next === "published" ? "Publish" : "Unpublish"}</Button>
        </form>
        <form action={duplicateProductAction}>
          <input type="hidden" name="id" value={product.id} />
          <Button type="submit" variant="outline">Duplicate</Button>
        </form>
      </AdminHeader>
      {one(sp.done) && <Notice>{one(sp.done)}</Notice>}
      {one(sp.error) && <Notice tone="error">{one(sp.error)}</Notice>}
      {!!missingFit?.length && <Notice>Find my size is hidden on this product: measurements missing for sizes {missingFit.join(", ")}.</Notice>}
      <ProductForm key={JSON.stringify(product)} product={product} categories={categories} collections={collections.map(({ id, name }) => ({ id, name }))} collectionIds={collectionIds} />
    </>
  );
}
