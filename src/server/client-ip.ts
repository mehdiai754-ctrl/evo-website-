import "server-only";
import { headers } from "next/headers";

/** Netlify's client IP header first; x-forwarded-for for local and other hosts. */
export async function clientIp() {
  const h = await headers();
  return h.get("x-nf-client-connection-ip") ?? h.get("x-forwarded-for")?.split(",")[0].trim() ?? "unknown";
}
