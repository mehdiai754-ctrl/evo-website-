// Shared product listing for /shop, /collections/[slug] and /search. All state lives in the URL (PLAN.md F4).
import Image from "next/image";
import { Suspense } from "react";
import { listProducts, type Product, type ProductFilter } from "@/server/data";
import { PAGE_SIZE, parseCatalogQuery, type SearchParams } from "@/lib/catalog-query";
import { ButtonLink } from "@/components/ui/button";
import { Price } from "@/components/ui/misc";
import { Sheet } from "@/components/ui/sheet";
import { CatalogControls, type Facets } from "./catalog-controls";
import { ProductCard } from "./product-card";

function facetsOf(products: Product[]): Facets {
  const sizes = new Set<string>();
  const colors = new Map<string, string>();
  for (const v of products.flatMap((p) => p.variants)) {
    if (!v.active) continue;
    sizes.add(v.size);
    colors.set(v.colorName, v.colorHex);
  }
  return { sizes: [...sizes], colors: [...colors].map(([name, hex]) => ({ name, hex })) };
}

function QuickView({ product }: { product: Product }) {
  const colors = [...new Map(product.variants.map((v) => [v.colorName, v.colorHex]))];
  const sizes = [...new Set(product.variants.map((v) => v.size))];
  const inStock = (size: string) => product.variants.some((v) => v.size === size && v.active && v.stockOnHand > 0);
  return (
    <div className="flex flex-col gap-5">
      <div className="relative aspect-[4/5] bg-stone">
        <Image src={product.images[0].src} alt={product.images[0].alt} fill sizes="30rem" className="object-cover" />
      </div>
      <div>
        <h3 className="display text-4xl">{product.name}</h3>
        <Price millimes={product.priceMillimes} saleMillimes={product.salePriceMillimes} className="mt-2 text-sm" />
      </div>
      <p className="text-sm leading-relaxed text-ink/80">{product.description}</p>
      <div>
        <p className="eyebrow mb-2">Colours</p>
        <ul className="flex flex-wrap gap-3 text-sm">
          {colors.map(([name, hex]) => (
            <li key={name} className="flex items-center gap-2">
              <span aria-hidden className="size-3 rounded-full border border-line" style={{ background: hex }} />
              {name}
            </li>
          ))}
        </ul>
      </div>
      <div>
        <p className="eyebrow mb-2">Sizes</p>
        <ul className="flex flex-wrap gap-2">
          {sizes.map((s) => (
            <li key={s} className={`eyebrow border border-line px-3 py-2 ${inStock(s) ? "" : "text-muted line-through"}`}>
              {s}
              {!inStock(s) && <span className="sr-only"> (sold out)</span>}
            </li>
          ))}
        </ul>
      </div>
      <ButtonLink href={`/products/${product.slug}`}>View full details</ButtonLink>
    </div>
  );
}

type Props = { scope: ProductFilter; searchParams: Promise<SearchParams> };

// Cache Components: reading searchParams must happen inside Suspense so the page shell can prerender.
export function Catalog(props: Props) {
  return (
    <Suspense fallback={<p className="border-y border-line px-gutter py-6 text-sm text-muted lg:px-10">Loading pieces…</p>}>
      <CatalogResults {...props} />
    </Suspense>
  );
}

async function CatalogResults({ scope, searchParams: spPromise }: Props) {
  const searchParams = await spPromise;
  const { filter, page } = parseCatalogQuery(searchParams);
  const [all, results] = await Promise.all([listProducts(scope), listProducts({ ...filter, ...scope })]);
  const shown = results.slice(0, page * PAGE_SIZE);

  const more = new URLSearchParams();
  for (const [k, v] of Object.entries(searchParams)) if (typeof v === "string") more.set(k, v);
  more.set("page", String(page + 1));

  return (
    <>
      <CatalogControls facets={facetsOf(all)} total={results.length} />
      {shown.length === 0 ? (
        <div className="flex flex-col items-center gap-6 px-gutter py-section text-center">
          <p className="display text-4xl">Nothing matches</p>
          <p className="max-w-sm text-sm text-muted">Try removing a filter, or browse everything we have.</p>
          <ButtonLink href="/shop" variant="outline">
            Shop all
          </ButtonLink>
        </div>
      ) : (
        <ul className="grid grid-cols-2 gap-x-gutter gap-y-10 px-gutter py-8 lg:grid-cols-4 lg:gap-x-6 lg:px-10 lg:py-10">
          {shown.map((p) => (
            <li key={p.id} className="group/qv relative">
              <ProductCard product={p} sizes="(min-width: 64rem) 25vw, 50vw" />
              {/* Sibling of the card link, not inside it: no nested interactive elements. */}
              <Sheet
                title={`Quick view: ${p.name}`}
                side="center"
                trigger="Quick view"
                triggerClassName="eyebrow absolute top-2 right-2 bg-paper px-2.5 py-2 text-[0.625rem] lg:opacity-0 lg:group-hover/qv:opacity-100 lg:focus-visible:opacity-100"
              >
                <QuickView product={p} />
              </Sheet>
            </li>
          ))}
        </ul>
      )}
      {shown.length < results.length && (
        <div className="flex flex-col items-center gap-3 pb-section">
          <p className="text-sm text-muted">
            Showing {shown.length} of {results.length}
          </p>
          <ButtonLink href={`?${more}`} scroll={false} variant="outline">
            Load more
          </ButtonLink>
        </div>
      )}
    </>
  );
}
