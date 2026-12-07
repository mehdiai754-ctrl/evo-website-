import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { getAdmin, minRoleFor, roleAllows } from "@/server/auth/admin";

/**
 * Refreshes the admin session cookie and turns away anonymous users, non-admins and staff on owner-only pages
 * before anything renders (layouts do not re-run on client navigation). requireAdmin in layouts and actions is the boundary.
 */
export async function proxy(req: NextRequest) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  // No backend configured (the storefront-only Vercel demo): the admin does not exist there.
  if (!url || !key) return new NextResponse("Not found", { status: 404, headers: { "X-Robots-Tag": "noindex" } });

  const path = req.nextUrl.pathname;
  if (path === "/admin/login") return NextResponse.next();

  let res = NextResponse.next({ request: req });
  const supabase = createServerClient(url, key, {
    cookies: {
      getAll: () => req.cookies.getAll(),
      setAll: (list) => {
        for (const { name, value } of list) req.cookies.set(name, value);
        res = NextResponse.next({ request: req });
        for (const { name, value, options } of list) res.cookies.set(name, value, options);
      },
    },
  });

  const admin = await getAdmin(supabase);
  const to = !admin ? "/admin/login" : !roleAllows(admin.role, minRoleFor(path)) ? "/admin/dashboard" : null;
  if (!to) return res;
  const redirect = NextResponse.redirect(new URL(to, req.url));
  for (const c of res.cookies.getAll()) redirect.cookies.set(c);
  return redirect;
}

export const config = { matcher: "/admin/:path*" };
