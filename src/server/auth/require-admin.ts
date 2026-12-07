import "server-only";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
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

/** The security boundary: call in every admin layout, Server Action and route handler. */
export async function requireAdmin(min: AdminRole = "staff") {
  await connection(); // never prerendered: auth checks the token clock (Date.now) on every request
  const admin = await getAdmin(await supabaseServer());
  if (!admin) redirect("/admin/login");
  if (!roleAllows(admin.role, min)) redirect("/admin/dashboard");
  return admin;
}
