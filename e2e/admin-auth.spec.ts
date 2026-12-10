import { expect, test, type Page } from "@playwright/test";
import { ACCOUNTS } from "./accounts";

// Own client IP per project, so these sign-ins stay clear of the 10 per 10 min per-IP login limit shared with auth.setup.
test.use({ extraHTTPHeaders: async ({ isMobile }, provide) => provide({ "x-nf-client-connection-ip": isMobile ? "203.0.113.21" : "203.0.113.20" }) });

async function signIn(page: Page, { email, password }: { email: string; password: string }) {
  await page.goto("/admin/login");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Sign in" }).click();
}

test("anonymous visitors are sent to sign in", async ({ page }) => {
  for (const path of ["/admin", "/admin/dashboard", "/admin/orders", "/admin/settings/shipping"]) {
    await page.goto(path);
    await expect(page).toHaveURL(/\/admin\/login$/);
  }
});

test("wrong password is refused", async ({ page }) => {
  await signIn(page, { ...ACCOUNTS.owner, password: "not-the-password" });
  await expect(page.getByText("Wrong email or password.")).toBeVisible();
  await page.goto("/admin/dashboard");
  await expect(page).toHaveURL(/\/admin\/login$/);
});

test("a login without an admin role is refused", async ({ page }) => {
  await signIn(page, ACCOUNTS.none);
  await expect(page.getByText("This account has no admin access.")).toBeVisible();
  await page.goto("/admin/orders");
  await expect(page).toHaveURL(/\/admin\/login$/);
});

test("staff reach staff pages but not settings or marketing", async ({ page }) => {
  await signIn(page, ACCOUNTS.staff);
  await expect(page.getByRole("heading", { level: 1, name: "Dashboard" })).toBeVisible();
  await page.goto("/admin/orders");
  await expect(page.getByRole("heading", { level: 1, name: "Orders" })).toBeVisible();
  for (const path of ["/admin/settings", "/admin/settings/shipping", "/admin/marketing/meta-pixel", "/admin/marketing/google-analytics"]) {
    await page.goto(path);
    await expect(page).toHaveURL(/\/admin\/dashboard$/);
  }
});

test("owner reaches settings", async ({ page }) => {
  await signIn(page, ACCOUNTS.owner);
  await expect(page.getByRole("heading", { level: 1, name: "Dashboard" })).toBeVisible();
  await page.goto("/admin/settings/shipping");
  await expect(page).toHaveURL(/\/admin\/settings\/shipping$/);
});

// Staff, not owner: sign-out is global and would also end the saved owner session the other specs reuse.
test("signing out ends the session on every device", async ({ page, browser, isMobile }) => {
  const other = await browser.newPage();
  await signIn(other, ACCOUNTS.staff);
  await expect(other.getByRole("heading", { level: 1, name: "Dashboard" })).toBeVisible();
  await signIn(page, ACCOUNTS.staff);
  await expect(page.getByRole("heading", { level: 1, name: "Dashboard" })).toBeVisible();
  if (isMobile) await page.getByRole("button", { name: "Open menu" }).click(); // sidebar is a drawer on phones
  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page).toHaveURL(/\/admin\/login$/);
  await page.goto("/admin/dashboard");
  await expect(page).toHaveURL(/\/admin\/login$/);
  await other.goto("/admin/orders");
  await expect(other).toHaveURL(/\/admin\/login$/);
  await other.close();
});

test.describe("rate limit", () => {
  test.use({ extraHTTPHeaders: async ({ isMobile }, provide) => provide({ "x-nf-client-connection-ip": isMobile ? "203.0.113.23" : "203.0.113.22" }) });

  test("sign-in attempts are rate limited", async ({ page, isMobile }) => {
    const creds = { email: `nobody-${isMobile ? "m" : "d"}@example.com`, password: "wrong" };
    for (let i = 0; i < 10; i++) {
      await signIn(page, creds);
      await expect(page.getByText("Wrong email or password.")).toBeVisible();
    }
    await signIn(page, creds);
    await expect(page.getByText("Too many sign-in attempts. Please wait 10 minutes and try again.")).toBeVisible();
  });
});

// Staff, not owner: a change signs out other sessions, which would end the saved owner session. auth.setup resets the password each run.
test("an admin changes their own password", async ({ page, isMobile }) => {
  const next = "evo-staff-new-pass-123";
  const change = async (current: string, to: string) => {
    await page.goto("/admin/account");
    await page.getByLabel("Current password").fill(current);
    await page.getByLabel("New password", { exact: true }).fill(to);
    await page.getByLabel("Repeat new password").fill(to);
    await page.getByRole("button", { name: "Change password" }).click();
  };
  await signIn(page, ACCOUNTS.staff);
  await expect(page.getByRole("heading", { level: 1, name: "Dashboard" })).toBeVisible();
  await change("not-the-password", next);
  await expect(page.getByText("Current password is wrong.").first()).toBeVisible();
  await change(ACCOUNTS.staff.password, next);
  await expect(page.getByText("Password changed.")).toBeVisible();
  if (isMobile) await page.getByRole("button", { name: "Open menu" }).click();
  await page.getByRole("button", { name: "Sign out" }).click();
  await signIn(page, ACCOUNTS.staff);
  await expect(page.getByText("Wrong email or password.")).toBeVisible();
  await signIn(page, { ...ACCOUNTS.staff, password: next });
  await expect(page.getByRole("heading", { level: 1, name: "Dashboard" })).toBeVisible();
  await change(next, ACCOUNTS.staff.password);
  await expect(page.getByText("Password changed.")).toBeVisible();
});
