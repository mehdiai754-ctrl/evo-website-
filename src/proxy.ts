import { NextResponse } from "next/server";

// The Vercel client demo shows the storefront only: Phase 1 admin has no real login and its changes don't persist there.
// shortcut: hides admin by host env, not auth; replaced by real admin auth in B2.
export function proxy() {
  if (process.env.VERCEL) return new NextResponse("Not found", { status: 404, headers: { "X-Robots-Tag": "noindex" } });
  return NextResponse.next();
}

export const config = { matcher: "/admin/:path*" };
