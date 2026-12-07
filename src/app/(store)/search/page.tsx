import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Catalog } from "@/components/store/catalog";
import { TrackEvent } from "@/components/store/consent-banner";
import { PageTitle } from "@/components/store/page-title";
import { SearchBox } from "@/components/store/search-box";
import { searchQuery } from "@/lib/catalog-query";
import { listCollections } from "@/server/data";

export const metadata: Metadata = { title: "Search", robots: { index: false } };

export default function SearchPage({ searchParams }: PageProps<"/search">) {
  return (
    <Suspense fallback={<PageTitle title="Search" />}>
      <SearchResults searchParams={searchParams} />
    </Suspense>
  );
}

async function SearchResults({ searchParams }: Pick<PageProps<"/search">, "searchParams">) {
  const q = searchQuery((await searchParams).q);
  const collections = await listCollections();
  return (
    <>
      <PageTitle title={q ? `“${q}”` : "Search"} eyebrow={q ? "Results for" : undefined}>
        <SearchBox key={q} defaultValue={q} />
      </PageTitle>
      {q && <TrackEvent event={{ name: "search", searchTerm: q }} />}
      {q ? (
        <Catalog scope={{ q }} searchParams={searchParams} />
      ) : (
        <nav aria-label="Collections" className="px-gutter pb-section lg:px-10">
          <h2 className="eyebrow text-muted">Or browse a collection</h2>
          <ul className="mt-4 flex flex-wrap gap-x-6 gap-y-2">
            {collections.map((c) => (
              <li key={c.id}>
                <Link href={`/collections/${c.slug}`} className="display text-3xl hover:underline underline-offset-4">
                  {c.name}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      )}
    </>
  );
}
