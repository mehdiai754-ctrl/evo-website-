import { formatTND } from "@/lib/money";
import { searchQuery } from "@/lib/catalog-query";
import { effectivePrice, listProducts } from "@/server/data";

// Suggestions for the search box: top 6 matches, minimal fields.
export async function GET(req: Request) {
  const q = searchQuery(new URL(req.url).searchParams.get("q"));
  if (q.length < 2) return Response.json([]);
  const products = (await listProducts({ q })).slice(0, 6);
  return Response.json(products.map((p) => ({ slug: p.slug, name: p.name, price: formatTND(effectivePrice(p)), image: p.images[0].src })));
}
