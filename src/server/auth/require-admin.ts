import "server-only";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { connection } from "next/server";
import { getAdmin, roleAllows, type AdminRole } from "./admin";

export async function supabaseServer() {
  const store = await cookies();
  return createServerClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!, {
    cookies: {
      getAll: () => store.getAll(),
      setAll: (list) => {
        // Server Components cannot set cookies; the proxy refreshes the session there.
        try { for (const { name, value, options } of list) store.set(name, value, options); } catch {}
      },
    },
  });
}

// One Auth + admin_users lookup per server render: layout gate and page both call requireAdmin, and each lookup is a network trip.
// React's cache only memoizes inside a render; Server Actions and route handlers still look up on every call.
const currentAdmin = cache(async () => getAdmin(await supabaseServer()));

/** The security boundary: call in every admin layout, Server Action and route handler. */
export async function requireAdmin(min: AdminRole = "staff") {
  await connection(); // never prerendered: auth checks the token clock (Date.now) on every request
  const admin = await currentAdmin();
  if (!admin) redirect("/admin/login");
  if (!roleAllows(admin.role, min)) redirect("/admin/dashboard");
  return admin;
}
