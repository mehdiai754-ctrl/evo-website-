import { expect, test, type Page } from "@playwright/test";

// The dev server's in-memory data is shared by both projects and every run, so each test places its own order and uses unique codes.
async function placeOrder(page: Page) {
  await page.goto("/products/oval-logo-tee");
  await page.getByRole("group", { name: /^Size/ }).locator("button[aria-pressed]:not([disabled])").first().click();
  await page.getByRole("button", { name: "Add to bag" }).click();
  await expect(page.getByText(/^Added to bag:/)).toBeVisible();
  await page.goto("/checkout");
  await page.getByLabel("Full name").fill("Admin Walkthrough");
  await page.getByLabel("Phone").fill(`9${String(Math.floor(Math.random() * 1e7)).padStart(7, "0")}`);
  await page.getByLabel("Governorate").selectOption({ label: "Tunis" });
  await page.getByLabel("City").fill("Tunis");
  await page.getByLabel("Address", { exact: true }).fill("3 Rue de Marseille");
  await page.getByRole("checkbox", { name: /I accept the terms/ }).check();
  await page.getByRole("button", { name: /^Place order/ }).click();
  await expect(page).toHaveURL(/\/order-confirmation\//);
  return (await page.getByText(/Your reference is/).textContent())!.match(/EVO-[A-Z0-9]{8}/)![0];
}

test("login screen leads to the dashboard with all report figures", async ({ page }) => {
  await page.goto("/admin");
  await expect(page).toHaveURL(/\/admin\/dashboard$/);
  await page.goto("/admin/login");
  await page.getByLabel("Email").fill("owner@example.com");
  await page.getByLabel("Password").fill("anything");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Dashboard" })).toBeVisible();
  for (const label of ["Gross sales", "Discounts", "Refunds", "Net revenue", "COD collected", "COD uncollected", "Pending", "Average order"])
    await expect(page.getByText(label, { exact: true }).first()).toBeVisible();
  await expect(page.getByRole("img", { name: "Daily sales, last 14 days" })).toBeVisible();
  for (const t of ["Recent orders", "Best sellers", "Low stock", "Promo code performance"]) await expect(page.getByRole("table", { name: new RegExp(t, "i") })).toBeVisible();
  await expect(page.getByText("Demo mode — sample data")).toBeVisible();
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/);
});

test("manage an order: find, confirm, ship, collect COD, note, refund", async ({ page }) => {
  const reference = await placeOrder(page);

  await page.goto("/admin/orders");
  await page.getByLabel("Search").fill(reference);
  await page.getByLabel("Status").selectOption("pending_confirmation");
  await page.getByRole("button", { name: "Apply" }).click();
  await expect(page).toHaveURL(new RegExp(`q=${reference}`));
  await expect(page.getByRole("status").filter({ hasText: /^1 order$/ })).toBeVisible();
  await page.getByRole("link", { name: reference }).click();
  await expect(page.getByRole("heading", { level: 1, name: reference })).toBeVisible();

  for (const [button, status] of [["Confirm order", "Confirmed"], ["Start processing", "Processing"], ["Mark shipped", "Shipped"]]) {
    await page.getByRole("button", { name: button }).click();
    await expect(page.getByRole("status").filter({ hasText: "Status updated." })).toBeVisible();
    await expect(page.getByText(`Status set to ${status}`)).toBeVisible();
  }
  await expect(page.getByRole("button", { name: "Cancel order" })).toHaveCount(0); // shipped orders cannot be cancelled

  await page.getByRole("button", { name: /^Mark COD collected/ }).click();
  await expect(page.getByText(/^COD collected: /)).toBeVisible();
  await expect(page.getByRole("button", { name: /^Mark COD collected/ })).toHaveCount(0);

  await page.getByLabel("Internal note").fill("Customer asked for evening delivery");
  await page.getByRole("button", { name: "Add note" }).click();
  await expect(page.getByText("Customer asked for evening delivery")).toBeVisible();

  await page.getByLabel("Refund amount (TND)").fill("5");
  await page.getByLabel("Reason").fill("Late delivery goodwill");
  await page.getByRole("button", { name: "Record refund" }).click();
  await expect(page.getByText(/Refunded 5\.000 TND — Late delivery goodwill/)).toBeVisible();
  await expect(page.getByText("Part refunded").first()).toBeVisible();

  // The browser blocks an over-refund (max attribute); the server check is covered in tests/unit/admin.test.ts.
  await page.getByLabel("Refund amount (TND)").fill("99999");
  expect(await page.getByLabel("Refund amount (TND)").evaluate((el: HTMLInputElement) => el.validity.rangeOverflow)).toBe(true);
});

test("cancel a pending order puts stock back", async ({ page }) => {
  const reference = await placeOrder(page);
  await page.goto(`/admin/orders?q=${reference}`);
  await page.getByRole("link", { name: reference }).click();
  await page.getByRole("button", { name: "Cancel order" }).click();
  await expect(page.getByText("Status set to Cancelled — stock restored")).toBeVisible();
  await expect(page.getByText("This order is closed (cancelled).")).toBeVisible();
});

test("create, validate, duplicate, deactivate and export promo codes", async ({ page }) => {
  const code = `E2E${Date.now().toString(36).toUpperCase()}`;
  await page.goto("/admin/promo-codes");
  await page.getByRole("link", { name: "New code" }).click();

  await page.getByLabel("Code", { exact: true }).fill(code.toLowerCase());
  await page.getByLabel("Description").fill("Launch week");
  await page.getByLabel("Discount (%)").fill("150");
  await page.getByRole("button", { name: "Create code" }).click();
  await expect(page.getByText("Between 0 and 100 %.")).toBeVisible();
  await expect(page.getByLabel("Description")).toHaveValue("Launch week"); // kept after a failed submit

  await page.getByLabel("Discount (%)").fill("15");
  await page.getByLabel("Maximum discount (TND, optional)").fill("40");
  await page.getByRole("button", { name: "Create code" }).click();
  await expect(page.getByRole("heading", { level: 1, name: code })).toBeVisible();
  await expect(page.getByText("15% off (max 40.000 TND)").first()).toBeVisible();
  await expect(page.getByText("Saved.")).toBeVisible();

  await page.getByRole("button", { name: "Duplicate" }).click();
  await expect(page.getByRole("heading", { level: 1, name: `${code}-COPY` })).toBeVisible();
  await expect(page.getByText("Inactive", { exact: true })).toBeVisible();

  await page.goto("/admin/promo-codes");
  await page.getByRole("button", { name: `Deactivate ${code}`, exact: true }).click();
  await expect(page.getByRole("button", { name: `Activate ${code}`, exact: true })).toBeVisible();

  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Export CSV" }).click();
  const file = await download;
  expect(file.suggestedFilename()).toMatch(/^evo-promo-codes-\d{4}-\d{2}-\d{2}\.csv$/);
  const csv = (await import("node:fs")).readFileSync((await file.path())!, "utf8");
  expect(csv.split("\r\n")[0]).toMatch(/^code,description,type,value/);
  expect(csv).toContain(`${code},Launch week,percent,15,`);
});
