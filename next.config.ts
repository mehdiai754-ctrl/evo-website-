import type { NextConfig } from "next";

const supabase = process.env.NEXT_PUBLIC_SUPABASE_URL;
const isDev = process.env.NODE_ENV === "development";
const urlParts = (url: string) => {
  const u = new URL(url);
  return { protocol: u.protocol.slice(0, -1) as "http" | "https", hostname: u.hostname, port: u.port };
};

// No nonces: Cache Components prerenders shells, which cannot carry a per-request nonce, so inline scripts need 'unsafe-inline'.
// Third parties: GA4 (googletagmanager / google-analytics) and Meta Pixel (connect.facebook.net / facebook.com), loaded only after consent.
const csp = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ""} https://www.googletagmanager.com https://connect.facebook.net`,
  "style-src 'self' 'unsafe-inline'",
  `img-src 'self' blob: data: https://www.facebook.com https://*.google-analytics.com https://*.googletagmanager.com${supabase ? ` ${new URL(supabase).origin}` : ""}`,
  `media-src 'self'${supabase ? ` ${new URL(supabase).origin}` : ""}`, // hero video
  "font-src 'self'",
  "connect-src 'self' https://*.google-analytics.com https://*.analytics.google.com https://*.googletagmanager.com https://www.facebook.com https://connect.facebook.net",
  "frame-src 'none'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
  ...(process.env.NEXT_PUBLIC_SITE_URL?.startsWith("https:") ? ["upgrade-insecure-requests"] : []), // not on http://localhost
].join("; ");

const nextConfig: NextConfig = {
  poweredByHeader: false,
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: [
          { key: "Content-Security-Policy", value: csp },
          { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=()" },
        ],
      },
    ];
  },
  cacheComponents: true,
  partialPrefetching: true,
  images: {
    // AVIF first (smaller than WebP at the same quality); browsers without it get WebP.
    formats: ["image/avif", "image/webp"],
    // Uploads are capped at 10 MB (media.ts MAX_BYTES); the optimizer's 50 MB default would buffer more than any real image.
    maximumResponseBody: 11_000_000,
    ...(supabase && {
      // Image files only: a hero video (mp4/webm, same bucket) is not an image, and the optimizer would download it in full, then fail uncached, on every request.
      remotePatterns: [{ ...urlParts(supabase), pathname: "/storage/v1/object/public/**/*.{jpg,png,webp,avif}" }],
      // The local Supabase stack serves images from 127.0.0.1, which next/image blocks unless allowed.
      dangerouslyAllowLocalIP: /^https?:\/\/(127\.0\.0\.1|localhost)[:/]/.test(supabase),
    }),
  },
  experimental: {
    // Media uploads send one image (max 10 MB) per Server Action; the action re-checks size and type. Global limit (B8 review): public actions are zod-capped and rate-limited, so an 11 MB body costs only parsing.
    serverActions: { bodySizeLimit: "11mb" },
    proxyClientMaxBodySize: "11mb",
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
