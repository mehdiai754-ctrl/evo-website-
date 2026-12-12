import "server-only";
import { isIP } from "node:net";
import { headers } from "next/headers";

/**
 * The rate-limit identity of the caller, or null when it cannot be trusted (callers then refuse the request).
 * Netlify's edge sets x-nf-client-connection-ip. x-forwarded-for is never read: a client can send any value there and get fresh rate-limit buckets.
 */
export async function clientIp() {
  return rateLimitKey((await headers()).get("x-nf-client-connection-ip"), process.env.NODE_ENV === "production");
}

/**
 * Only an IP literal is a key, so a junk header cannot write arbitrary keys. IPv6 is keyed on its /64: one host usually owns the whole prefix.
 * Missing or invalid in production fails closed. In dev and tests (next dev, no edge) everyone shares one "unknown" bucket.
 */
export function rateLimitKey(header: string | null, production: boolean): string | null {
  const ip = header?.trim() ?? "";
  if (isIP(ip) === 4) return ip;
  if (isIP(ip) === 6) return ipv6Prefix64(ip);
  if (production) {
    console.error("clientIp: missing or invalid x-nf-client-connection-ip; refusing the request");
    return null;
  }
  return "unknown";
}

function ipv6Prefix64(ip: string) {
  const [head, tail = ""] = ip.split("::");
  const groups = (s: string) => (s ? s.split(":") : []);
  const left = groups(head);
  // An embedded IPv4 tail (::ffff:1.2.3.4) only affects the low 64 bits, which are dropped.
  const full = ip.includes("::") ? [...left, ...Array(8 - left.length - groups(tail).length).fill("0")] : left;
  return full.slice(0, 4).map((g) => parseInt(g, 16).toString(16)).join(":") + "::/64";
}
