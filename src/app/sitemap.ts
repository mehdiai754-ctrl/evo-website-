import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/site";
import { listCollections, listLookbooks, listProducts } from "@/server/data";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [products, collections, lookbooks] = await Promise.all([listProducts(), listCollections(), listLookbooks()]);
  const paths = [
    "/", "/shop", "/lookbook", "/about", "/contact", "/faq", "/track-order",
    ...["shipping", "returns", "privacy", "terms"].map((s) => `/policies/${s}`),
    ...collections.map((c) => `/collections/${c.slug}`),
    ...lookbooks.map((l) => `/lookbook/${l.slug}`),
    ...products.map((p) => `/products/${p.slug}`),
  ];
  return paths.map((p) => ({ url: `${SITE_URL}${p}` }));
}
