import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Catalog } from "@/components/store/catalog";
import { PageTitle } from "@/components/store/page-title";
import { getCollectionBySlug, listCollections } from "@/server/data";

// Cache Components needs at least one param at build; an empty catalogue gets a placeholder that 404s.
export async function generateStaticParams() {
  const params = (await listCollections()).map((c) => ({ slug: c.slug }));
  return params.length ? params : [{ slug: "_" }];
}

export async function generateMetadata({ params }: PageProps<"/collections/[slug]">): Promise<Metadata> {
  const c = await getCollectionBySlug((await params).slug);
  return c ? { title: c.name, description: c.description, alternates: { canonical: `/collections/${c.slug}` } } : {};
}

// params are awaited inside Suspense so the [slug] App Shell prerenders without a URL; Next re-renders it at runtime whenever the store tag is refreshed.
export default function CollectionPage(props: PageProps<"/collections/[slug]">) {
  // A real element, not null: with an empty fallback Next scrolls the new page to the footer while it loads.
  return <Suspense fallback={<div className="min-h-dvh" aria-busy="true" />}><CollectionPageContent {...props} /></Suspense>;
}

async function CollectionPageContent({ params, searchParams }: PageProps<"/collections/[slug]">) {
  const collection = await getCollectionBySlug((await params).slug);
  if (!collection) notFound();
  return (
    <>
      <PageTitle eyebrow="Collection" title={collection.name} intro={collection.description} />
      <Catalog scope={{ collection: collection.slug }} searchParams={searchParams} />
    </>
  );
}
