"use server";
import { redirect } from "next/navigation";
import { z } from "zod";
import { getAdmin } from "@/server/auth/admin";
import { supabaseServer } from "@/server/auth/require-admin";
import { clientIp } from "@/server/client-ip";
import { rateLimit } from "@/server/data";
import { audit } from "@/server/services/audit";

export type LoginState = { error: string } | null;

const loginSchema = z.object({ email: z.email(), password: z.string().min(1) });

export async function signIn(_: LoginState, fd: FormData): Promise<LoginState> {
  const parsed = loginSchema.safeParse(Object.fromEntries(fd));
  if (!parsed.success) return { error: "Enter your email and password." };
  // Supabase only sees this server's IP, so its own per-IP sign-in limit cannot tell attackers apart.
  // No per-email limit: anyone knowing an admin's email could fill it and lock that admin out.
  const ip = await clientIp();
  if (!ip || !(await rateLimit(`login:ip:${ip}`, 10, 600)))
    return { error: "Too many sign-in attempts. Please wait 10 minutes and try again." };
  const supabase = await supabaseServer();
  const { error } = await supabase.auth.signInWithPassword(parsed.data);
  if (error) return { error: "Wrong email or password." };
  const admin = await getAdmin(supabase);
  if (!admin) {
    await supabase.auth.signOut({ scope: "local" });
    return { error: "This account has no admin access." };
  }
  await audit({ actorId: admin.id, action: "sign_in", entityType: "admin_user", entityId: admin.id });
  redirect("/admin/dashboard");
}

export async function signOut() {
  const supabase = await supabaseServer();
  const admin = await getAdmin(supabase);
  if (admin) await audit({ actorId: admin.id, action: "sign_out", entityType: "admin_user", entityId: admin.id });
  // Global: also ends sessions on other devices, so signing out after a lost phone or shared computer actually cuts access.
  await supabase.auth.signOut({ scope: "global" });
  redirect("/admin/login");
}
