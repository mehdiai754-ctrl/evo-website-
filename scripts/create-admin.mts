// Create or update an admin login (ADMIN_SETUP.md). Idempotent: an existing email gets the new password and role.
// Usage: npm run admin:create -- <email> <password> <owner|staff|none>   ("none" = a login with no admin access, for tests)
// Needs NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SECRET_KEY (read from .env.local when present).
import { createClient } from "@supabase/supabase-js";

try { process.loadEnvFile(".env.local"); } catch {}
const [email, password, role = "owner"] = process.argv.slice(2);
if (!email || !password || !["owner", "staff", "none"].includes(role)) {
  console.error("Usage: npm run admin:create -- <email> <password> <owner|staff|none>");
  process.exit(1);
}
// The admin API skips Auth password rules, so enforce the length here.
if (password.length < 12) throw new Error("Use a password of at least 12 characters.");
const url = process.env.NEXT_PUBLIC_SUPABASE_URL, secret = process.env.SUPABASE_SECRET_KEY;
if (!url || !secret) throw new Error("Set NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SECRET_KEY.");
const sb = createClient(url, secret, { auth: { persistSession: false, autoRefreshToken: false } });

const created = await sb.auth.admin.createUser({ email, password, email_confirm: true });
let id = created.data.user?.id;
if (!id) {
  if (created.error?.code !== "email_exists") throw created.error;
  // shortcut: scans the first 1,000 users; fine for a store's handful of admins.
  const { data, error } = await sb.auth.admin.listUsers({ perPage: 1000 });
  if (error) throw error;
  id = data.users.find((u) => u.email?.toLowerCase() === email.toLowerCase())?.id;
  if (!id) throw new Error(`User ${email} exists but was not found.`);
  const { error: e } = await sb.auth.admin.updateUserById(id, { password });
  if (e) throw e;
}

const { error } = role === "none"
  ? await sb.from("admin_users").delete().eq("user_id", id)
  : await sb.from("admin_users").upsert({ user_id: id, role, display_name: email.split("@")[0], active: true });
if (error) throw error;
console.log(`${email}: ${role === "none" ? "no admin access" : role}`);
