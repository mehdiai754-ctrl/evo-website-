"use server";
import { z } from "zod";
import { requireAdmin, supabaseServer } from "@/server/auth/require-admin";
import { rateLimit } from "@/server/data";
import { audit } from "@/server/services/audit";
import type { FormState } from "../_lib/form";

// Matches supabase/config.toml minimum_password_length and scripts/create-admin.mts.
const schema = z.object({
  current: z.string().min(1, "Enter your current password."),
  next: z.string().min(12, "Use at least 12 characters.").max(72, "Use at most 72 characters."),
  confirm: z.string(),
}).refine((d) => d.next === d.confirm, { path: ["confirm"], message: "The two new passwords do not match." });

// Errors never echo the form back: passwords must not travel back to the page.
export async function changePasswordAction(_: FormState, fd: FormData): Promise<FormState> {
  const admin = await requireAdmin();
  const parsed = schema.safeParse(Object.fromEntries(fd));
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const i of parsed.error.issues) fieldErrors[String(i.path[0])] ??= i.message;
    return { error: "Please check the highlighted fields.", fieldErrors };
  }
  // A stolen session must not be able to guess the current password.
  if (!(await rateLimit(`password:${admin.id}`, 10, 600)))
    return { error: "Too many attempts. Please wait 10 minutes and try again." };
  const supabase = await supabaseServer();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user?.email) return { error: "Your session has expired. Sign in again." };
  const check = await supabase.auth.signInWithPassword({ email: user.email, password: parsed.data.current });
  if (check.error) return { error: "Current password is wrong.", fieldErrors: { current: "Current password is wrong." } };
  if (parsed.data.next === parsed.data.current) return { error: "Choose a new password, not the current one.", fieldErrors: { next: "Same as the current password." } };
  const { error } = await supabase.auth.updateUser({ password: parsed.data.next });
  if (error) return { error: `Password not changed: ${error.message}` };
  // Ends sessions elsewhere (their current access token lives out its jwt_expiry); this device stays signed in.
  await supabase.auth.signOut({ scope: "others" });
  await audit({ actorId: admin.id, action: "password_change", entityType: "admin_user", entityId: admin.id });
  return { ok: "Password changed. Other devices are signed out within the hour." };
}
