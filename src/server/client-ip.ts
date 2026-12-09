import "server-only";
import { headers } from "next/headers";

/** Netlify's edge sets this header. x-forwarded-for is never read: a client can send any value there and get fresh rate-limit buckets. */
// shortcut: without the header (next start, other hosts) every visitor shares one "unknown" bucket; read the host's own client-IP header if the site moves.
export async function clientIp() {
  return (await headers()).get("x-nf-client-connection-ip") ?? "unknown";
}
