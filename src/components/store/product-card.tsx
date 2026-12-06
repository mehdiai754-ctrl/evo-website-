import Image from "next/image";
import Link from "next/link";
import type { Product } from "@/server/data";
import { Badge, Price } from "@/components/ui/misc";

const NEW_DAYS = 30;
const DEMO_TODAY = Date.UTC(2026, 11, 6);

export function ProductCard({ product, sizes = "(min-width: 64rem) 25vw, 70vw" }: { product: Product; sizes?: string }) {
  const [front, back] = product.images;
  const soldOut = !product.variants.some((v) => v.active && v.stockOnHand > 0);
  // shortcut: fixed demo "today" (the seed's base date) keeps static renders deterministic; use the real date in Phase 2.
  const isNew = Date.parse(product.publishedAt) > DEMO_TODAY - NEW_DAYS * 86_400_000;

  // relative: keeps the sr-only "Was" price inside scroll rails instead of widening the page.
  return (
    <Link href={`/products/${product.slug}`} className="group relative block">
      <div className="relative aspect-[4/5] overflow-hidden bg-stone">
        <Image src={front.src} alt={front.alt} fill sizes={sizes} className="object-cover transition-opacity duration-500 group-hover:opacity-0" />
        {back && <Image src={back.src} alt="" fill sizes={sizes} className="object-cover opacity-0 transition-opacity duration-500 group-hover:opacity-100" />}
        <div className="absolute top-2 left-2 flex gap-1">
          {soldOut ? <Badge tone="muted">Sold out</Badge> : product.salePriceMillimes !== null ? <Badge tone="sale">Sale</Badge> : isNew && <Badge>New</Badge>}
        </div>
      </div>
      <div className="mt-3 flex flex-col gap-1 text-sm">
        <h3 className="font-medium">{product.name}</h3>
        <Price millimes={product.priceMillimes} saleMillimes={product.salePriceMillimes} className="text-ink/80" />
      </div>
    </Link>
  );
}
