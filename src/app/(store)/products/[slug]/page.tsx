import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ProductCard } from "@/components/store/product-card";
import { ProductDetail, RecentlyViewed } from "@/components/store/product-detail";
import { TrackEvent } from "@/components/store/consent-banner";
import { Accordion } from "@/components/ui/misc";
import { Sheet } from "@/components/ui/sheet";
import { formatTND, MILLIMES_PER_TND } from "@/lib/money";
import { OG_BASE, SITE_URL } from "@/lib/site";
import { chartForProduct, requiredMeasures, type FitChart } from "@/lib/fit/chart";
import { MEASURE_LABEL } from "@/lib/fit/config";
import { effectivePrice, getProductBySlug, listProducts, listShippingZones, type Product } from "@/server/data";

// Cache Components needs at least one param at build; an empty catalogue gets a placeholder that 404s.
export async function generateStaticParams() {
  const params = (await listProducts()).map((p) => ({ slug: p.slug }));
  return params.length ? params : [{ slug: "_" }];
}

export async function generateMetadata({ params }: PageProps<"/products/[slug]">): Promise<Metadata> {
  const p = await getProductBySlug((await params).slug);
  if (!p) return {};
  return {
    title: p.seoTitle || p.name,
    description: p.seoDescription || p.description,
    alternates: { canonical: `/products/${p.slug}` },
    openGraph: { ...OG_BASE, title: p.name, description: p.description, images: p.images.slice(0, 1).map((i) => ({ url: i.src, alt: i.alt })) },
  };
}

function productJsonLd(p: Product) {
  const url = `${SITE_URL}/products/${p.slug}`;
  const inStock = p.variants.some((v) => v.active && v.stockOnHand > 0);
  return [
    {
      "@context": "https://schema.org",
      "@type": "Product",
      name: p.name,
      description: p.description,
      // Uploaded images are already absolute Supabase URLs; site paths get the origin.
      image: p.images.map((i) => new URL(i.src, SITE_URL).href),
      sku: p.variants[0]?.sku,
      brand: { "@type": "Brand", name: "EVO" },
      offers: {
        "@type": "Offer",
        url,
        priceCurrency: "TND",
        price: (effectivePrice(p) / MILLIMES_PER_TND).toFixed(3),
        availability: `https://schema.org/${inStock ? "InStock" : "OutOfStock"}`,
        itemCondition: "https://schema.org/NewCondition",
      },
    },
    {
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "Home", item: `${SITE_URL}/` },
        { "@type": "ListItem", position: 2, name: "Shop", item: `${SITE_URL}/shop` },
        { "@type": "ListItem", position: 3, name: p.name, item: url },
      ],
    },
  ];
}

/** Generated from the product's complete fit chart (B9): garment measurements in cm. */
function SizeGuideTable({ chart }: { chart: FitChart }) {
  const columns = requiredMeasures(chart.category);
  return (
    <div className="flex flex-col gap-4 text-sm">
      <table className="w-full tabular-nums">
        <thead>
          <tr className="border-b border-ink text-left">
            <th scope="col" className="eyebrow py-2">Size</th>
            {columns.map((m) => <th key={m} scope="col" className="eyebrow py-2">{MEASURE_LABEL[m]} (cm)</th>)}
          </tr>
        </thead>
        <tbody>
          {chart.sizes.map((s) => (
            <tr key={s.size} className="border-b border-line">
              <th scope="row" className="py-2 text-left font-medium">{s.size}</th>
              {columns.map((m) => <td key={m} className="py-2">{s.measures[m]}</td>)}
            </tr>
          ))}
        </tbody>
      </table>
      <p className="text-ink/80">Garment measurements, taken flat. Not sure? Use Find my size.</p>
    </div>
  );
}

// params are awaited inside Suspense so the [slug] App Shell prerenders without a URL; Next re-renders it at runtime whenever the store tag is refreshed.
export default function ProductPage(props: PageProps<"/products/[slug]">) {
  // A real element, not null: with an empty fallback Next scrolls the new page to the footer while it loads.
  return <Suspense fallback={<div className="min-h-dvh" aria-busy="true" />}><ProductPageContent {...props} /></Suspense>;
}

async function ProductPageContent({ params }: PageProps<"/products/[slug]">) {
  const product = await getProductBySlug((await params).slug);
  if (!product) notFound();
  const [all, zones] = await Promise.all([listProducts({ sort: "new" }), listShippingZones()]);
  const others = all.filter((p) => p.id !== product.id);
  const fit = chartForProduct(product.fitChart, [...new Set(product.variants.filter((v) => v.active).map((v) => v.size))]);
  const related = [...others.filter((p) => p.category === product.category), ...others.filter((p) => p.category !== product.category)].slice(0, 4);

  return (
    <>
      <script
        type="application/ld+json"
        // "<" escaped so product text can never close the script tag.
        dangerouslySetInnerHTML={{ __html: JSON.stringify(productJsonLd(product)).replace(/</g, "\\u003c") }}
      />
      <TrackEvent event={{ name: "view_item", items: [{ id: product.id, name: product.name, category: product.category, priceMillimes: product.salePriceMillimes ?? product.priceMillimes, quantity: 1 }] }} />
      <div className="pt-4 lg:pt-8">
        <ProductDetail
          product={product}
          fitChart={fit}
          sizeGuide={
            fit && (
              <Sheet title="Size guide" trigger="Size guide" triggerClassName="eyebrow text-muted underline underline-offset-4 hover:text-ink">
                <SizeGuideTable chart={fit} />
              </Sheet>
            )
          }
        >
          <Accordion
            items={[
              { title: "Description", content: <p>{product.description}</p> },
              {
                title: "Specifications",
                content: (
                  <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-1">
                    {product.specs.map((s) => (
                      <div key={s.label} className="contents">
                        <dt className="text-muted">{s.label}</dt>
                        <dd>{s.value}</dd>
                      </div>
                    ))}
                  </dl>
                ),
              },
              { title: "Fabric & care", content: <><p>{product.fabric}</p><p className="mt-2">{product.care}</p></> },
              {
                title: "Shipping & returns",
                content: (
                  <>
                    <ul className="flex flex-col gap-1">
                      {zones.map((z) => (
                        <li key={z.id}>
                          {z.name}: {formatTND(z.rateMillimes)} · {z.etaText}
                          {z.freeThresholdMillimes !== null && <> · free over {formatTND(z.freeThresholdMillimes)}</>}
                        </li>
                      ))}
                    </ul>
                    <p className="mt-2">
                      Cash on delivery available across all 24 governorates.{" "}
                      <Link href="/policies/returns" className="underline underline-offset-4">Returns policy</Link>
                    </p>
                  </>
                ),
              },
            ]}
          />
        </ProductDetail>
      </div>

      {related.length > 0 && (
        <section aria-labelledby="related-title" className="px-gutter pt-section lg:px-10 lg:pt-section-lg">
          <h2 id="related-title" className="display mb-6 text-4xl">You may also like</h2>
          <ul className="grid grid-cols-2 gap-x-gutter gap-y-8 lg:grid-cols-4 lg:gap-x-6">
            {related.map((p) => (
              <li key={p.id}>
                <ProductCard product={p} sizes="(min-width: 64rem) 25vw, 50vw" />
              </li>
            ))}
          </ul>
        </section>
      )}
      <RecentlyViewed product={product} />
    </>
  );
}
