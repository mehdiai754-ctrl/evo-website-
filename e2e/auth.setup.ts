import { execFileSync } from "node:child_process";
import { expect, test as setup } from "@playwright/test";
import { ACCOUNTS, OWNER_STATE } from "./accounts";
import { assertLocalStack } from "./cleanup";

setup("create test logins and save an owner session", async ({ page }) => {
  try { process.loadEnvFile(".env.local"); } catch {}
  assertLocalStack();
  setup.setTimeout(120_000); // three create-admin processes (~5 s each here) plus a sign-in; the 30 s default was borderline
  for (const [role, a] of Object.entries(ACCOUNTS))
    execFileSync(process.execPath, ["node_modules/tsx/dist/cli.mjs", "scripts/create-admin.mts", a.email, a.password, role], { stdio: "inherit" });
  await page.goto("/admin/login");
  await page.getByLabel("Email").fill(ACCOUNTS.owner.email);
  await page.getByLabel("Password").fill(ACCOUNTS.owner.password);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Dashboard" })).toBeVisible({ timeout: 30_000 });
  await page.context().storageState({ path: OWNER_STATE });
});
