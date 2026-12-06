"use server";
import { redirect } from "next/navigation";

// shortcut: Phase 1 has no auth; the form only navigates. B2 replaces this with Supabase Auth + requireAdmin.
export async function demoLogin() {
  redirect("/admin/dashboard");
}
