// Needs the local stack (npx supabase start) and .env.local. Run: npm run test:integration
import { createClient } from "@supabase/supabase-js";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { getAdmin, minRoleFor, roleAllows } from "@/server/auth/admin";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const publishable = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!;
const service = createClient(url, process.env.SUPABASE_SECRET_KEY!, { auth: { persistSession: false } });
const password = "integration-test-pass";
const run = Date.now();
const users: Record<string, string> = {};
const anonClient = () => createClient(url, publishable, { auth: { persistSession: false } });

async function signedIn(name: string) {
  const c = anonClient();
  const { error } = await c.auth.signInWithPassword({ email: `${name}-${run}@evo.test`, password });
  if (error) throw error;
  return c;
}

beforeAll(async () => {
  for (const [name, role, active] of [["user", null, true], ["inactive", "owner", false], ["staff", "staff", true], ["owner", "owner", true]] as const) {
    const { data, error } = await service.auth.admin.createUser({ email: `${name}-${run}@evo.test`, password, email_confirm: true });
    if (error) throw error;
    users[name] = data.user.id;
    if (role) {
      const { error: e } = await service.from("admin_users").insert({ user_id: data.user.id, role, active });
      if (e) throw e;
    }
  }
});

afterAll(async () => {
  for (const id of Object.values(users)) await service.auth.admin.deleteUser(id); // cascades to admin_users
});

describe("getAdmin", () => {
  it("rejects anonymous visitors", async () => expect(await getAdmin(anonClient())).toBeNull());
  it("rejects a signed-in user with no admin_users row", async () => expect(await getAdmin(await signedIn("user"))).toBeNull());
  it("rejects a deactivated admin", async () => expect(await getAdmin(await signedIn("inactive"))).toBeNull());
  it("returns staff and owner with their role", async () => {
    expect(await getAdmin(await signedIn("staff"))).toMatchObject({ id: users.staff, role: "staff" });
    expect(await getAdmin(await signedIn("owner"))).toMatchObject({ id: users.owner, role: "owner" });
  });
  it("ignores a role claimed in user metadata", async () => {
    await service.auth.admin.updateUserById(users.user, { user_metadata: { role: "owner" }, app_metadata: { role: "owner" } });
    expect(await getAdmin(await signedIn("user"))).toBeNull();
  });
  it("cannot be promoted by the user themselves through the API", async () => {
    const c = await signedIn("staff");
    await c.from("admin_users").update({ role: "owner" }).eq("user_id", users.staff);
    expect(await getAdmin(c)).toMatchObject({ role: "staff" });
  });
});

describe("role rules", () => {
  it("owner passes every check, staff only staff", () => {
    expect(roleAllows("owner", "owner")).toBe(true);
    expect(roleAllows("owner", "staff")).toBe(true);
    expect(roleAllows("staff", "staff")).toBe(true);
    expect(roleAllows("staff", "owner")).toBe(false);
  });
  it("settings and marketing are owner-only, the rest staff", () => {
    for (const p of ["/admin/settings", "/admin/settings/shipping", "/admin/marketing/meta-pixel"]) expect(minRoleFor(p)).toBe("owner");
    for (const p of ["/admin/dashboard", "/admin/orders/1", "/admin/settingsx", "/admin/products"]) expect(minRoleFor(p)).toBe("staff");
  });
});
