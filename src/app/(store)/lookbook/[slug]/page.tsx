import type { Metadata } from "next";
import Image from "next/image";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ProductCard } from "@/components/store/product-card";
import { Reveal } from "@/components/store/reveal";
import { OG_BASE } from "@/lib/site";
import { getLookbookBySlug, getProductsByIds, listLookbooks } from "@/server/data";

// Cache Components needs at least one param at build; an empty catalogue gets a placeholder that 404s.
export async function generateStaticParams() {
  const params = (await listLookbooks()).map((l) => ({ slug: l.slug }));
  return params.length ? params : [{ slug: "_" }];
}

export async function generateMetadata({ params }: PageProps<"/lookbook/[slug]">): Promise<Metadata> {
  const lb = await getLookbookBySlug((await params).slug);
  if (!lb) return {};
  return {
    title: lb.title,
    description: lb.intro,
    alternates: { canonical: `/lookbook/${lb.slug}` },
    openGraph: { ...OG_BASE, type: "article", title: lb.title, description: lb.intro, images: [lb.cover] },
  };
}

// params are awaited inside Suspense so the [slug] App Shell prerenders without a URL; Next re-renders it at runtime whenever the store tag is refreshed.
export default function LookbookPage(props: PageProps<"/lookbook/[slug]">) {
  // A real element, not null: with an empty fallback Next scrolls the new page to the footer while it loads.
  return <Suspense fallback={<div className="min-h-dvh" aria-busy="true" />}><LookbookPageContent {...props} /></Suspense>;
}

async function LookbookPageContent({ params }: PageProps<"/lookbook/[slug]">) {
  const lb = await getLookbookBySlug((await params).slug);
  if (!lb) notFound();
  const products = await getProductsByIds(lb.productIds);

  return (
    <article>
      <header className="page-grid gap-y-6 pt-10 pb-section lg:pt-16 lg:pb-section-lg">
        <div className="col-span-4 lg:col-span-7">
          <p className="eyebrow text-muted">{lb.kind}</p>
          <h1 className="display mt-2 text-6xl break-words lg:text-9xl">{lb.title}</h1>
        </div>
        <div className="col-span-4 self-end lg:col-span-4 lg:col-start-9">
          <p className="font-serif text-3xl leading-tight italic">{lb.intro}</p>
          <p className="mt-4 max-w-prose leading-relaxed text-ink/80">{lb.body}</p>
        </div>
      </header>

      {/* Alternating full-bleed / paired images give the editorial rhythm. */}
      <ul className="grid grid-cols-2 gap-gutter px-gutter lg:gap-6 lg:px-10">
        {lb.images.map((img, i) => {
          const wide = i % 3 === 0;
          return (
            <li key={img.alt} className={wide ? "col-span-2" : ""}>
              <Reveal>
                <figure>
                  <div className={`relative overflow-hidden bg-stone ${wide ? "aspect-[4/5] lg:aspect-[16/9]" : "aspect-[3/4]"}`}>
                    <Image src={img.src} alt={img.alt} fill priority={i === 0} sizes={wide ? "100vw" : "50vw"} className="object-cover" />
                  </div>
                  <figcaption className="eyebrow mt-2 text-muted">{img.caption}</figcaption>
                </figure>
              </Reveal>
            </li>
          );
        })}
      </ul>

      {products.length > 0 && (
        <section aria-labelledby="shop-the-look" className="px-gutter py-section lg:px-10 lg:py-section-lg">
          <h2 id="shop-the-look" className="display mb-6 text-4xl lg:text-6xl">Shop the look</h2>
          <ul className="grid grid-cols-2 gap-x-gutter gap-y-8 lg:grid-cols-4 lg:gap-x-6">
            {products.map((p) => (
              <li key={p.id}>
                <ProductCard product={p} sizes="(min-width: 64rem) 25vw, 50vw" />
              </li>
            ))}
          </ul>
        </section>
      )}
    </article>
  );
}
