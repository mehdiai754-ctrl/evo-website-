import type { SupabaseClient } from "@supabase/supabase-js";

// Shared by the proxy and requireAdmin, so no "server-only" / next/headers here.
export type AdminRole = "owner" | "staff";
export type Admin = { id: string; role: AdminRole; name: string };

/** Owner satisfies every role; staff only "staff" (mirrors private.has_admin_role). */
export const roleAllows = (role: AdminRole, min: AdminRole) => role === "owner" || min === "staff";

/** Owner-only areas (PLAN.md §8): settings (store, shipping, payments) and marketing. */
const OWNER_PATHS = ["/admin/settings", "/admin/marketing"];
export const minRoleFor = (path: string): AdminRole =>
  OWNER_PATHS.some((p) => path === p || path.startsWith(`${p}/`)) ? "owner" : "staff";

/**
 * The signed-in, active admin, or null. getUser() asks the Auth server, so a session ended by sign-out (on any device) is refused at once;
 * getClaims() checks ES256 tokens locally and kept accepting them until expiry (up to 1 h). Never trust getSession() alone.
 * The role comes from admin_users, never from user metadata. RLS hides the row from non-admins and inactive admins.
 */
export async function getAdmin(supabase: SupabaseClient): Promise<Admin | null> {
  const { data, error } = await supabase.auth.getUser();
  if (error && error.name !== "AuthSessionMissingError") console.error("getAdmin: session check failed:", error.message);
  const id = data?.user?.id;
  if (!id) return null;
  const { data: row, error: dbError } = await supabase.from("admin_users").select("role, display_name, active").eq("user_id", id).maybeSingle();
  if (dbError) console.error("getAdmin: admin_users lookup failed:", dbError.message);
  return row?.active ? { id, role: row.role as AdminRole, name: row.display_name } : null;
}
