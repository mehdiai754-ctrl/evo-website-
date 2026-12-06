import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Catalog } from "@/components/store/catalog";
import { PageTitle } from "@/components/store/page-title";
import { getCollectionBySlug, listCollections } from "@/server/data";

export async function generateStaticParams() {
  return (await listCollections()).map((c) => ({ slug: c.slug }));
}

export async function generateMetadata({ params }: PageProps<"/collections/[slug]">): Promise<Metadata> {
  const c = await getCollectionBySlug((await params).slug);
  return c ? { title: c.name, description: c.description, alternates: { canonical: `/collections/${c.slug}` } } : {};
}

export default async function CollectionPage({ params, searchParams }: PageProps<"/collections/[slug]">) {
  const collection = await getCollectionBySlug((await params).slug);
  if (!collection) notFound();
  return (
    <>
      <PageTitle eyebrow="Collection" title={collection.name} intro={collection.description} />
      <Catalog scope={{ collection: collection.slug }} searchParams={searchParams} />
    </>
  );
}
