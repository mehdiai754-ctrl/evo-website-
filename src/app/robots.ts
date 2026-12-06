import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/site";

export default function robots(): MetadataRoute.Robots {
  // The Vercel deployment is a temporary client demo with stock photos: keep it out of search engines.
  if (process.env.VERCEL) return { rules: { userAgent: "*", disallow: "/" } };
  return {
    rules: { userAgent: "*", allow: "/", disallow: ["/admin", "/api", "/cart", "/checkout", "/order-confirmation", "/search", "/design"] },
    sitemap: `${SITE_URL}/sitemap.xml`,
  };
}
