// Absolute origin for canonical URLs, Open Graph, sitemap and JSON-LD.
// On Vercel with no explicit value, use the project's production domain (system env, server-side only).
const vercelUrl = process.env.VERCEL_PROJECT_PRODUCTION_URL && `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`;
export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || vercelUrl || "http://localhost:3000").replace(/\/$/, "");
// Child pages that set openGraph replace the parent's object wholesale, so they spread this.
export const OG_BASE = { siteName: "EVO", type: "website", locale: "en_TN" } as const;
