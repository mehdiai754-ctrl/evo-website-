import { expect, test } from "@playwright/test";

// Test catalogue (e2e/demo-catalog.ts) is deterministic: coach-jacket has Black/M at 0 stock; crossbody-bag's only variant is at 0.
test("out-of-stock variants cannot be added to the bag", async ({ page }) => {
  await page.goto("/products/coach-jacket");
  await expect(page.getByRole("heading", { level: 1, name: "Coach Jacket" })).toBeVisible();
  await expect(page.getByRole("button", { name: "M (sold out)" })).toBeDisabled();
  await expect(page.getByRole("button", { name: "Add to bag" })).toBeDisabled(); // no size chosen yet

  await page.goto("/products/crossbody-bag");
  await expect(page.getByTestId("stock-status")).toHaveText("Sold out");
  await expect(page.getByRole("button", { name: "Sold out", exact: true })).toBeDisabled();
  await expect(page.getByRole("button", { name: "Bag, 0 items" })).toBeVisible();
});

test("quantity is capped at stock and the bag count updates", async ({ page }) => {
  await page.goto("/products/coach-jacket");
  await page.getByRole("button", { name: "L", exact: true }).click();
  const qty = page.getByLabel("Quantity");
  const max = await qty.locator("option").count();
  expect(max).toBeGreaterThan(0);
  await qty.selectOption(String(max));
  await page.getByRole("button", { name: "Add to bag" }).click();
  await expect(page.getByRole("dialog", { name: "Your bag" }).getByRole("status")).toHaveText(/^Added to bag: Coach Jacket/); // bag opens on add and announces it
  await page.keyboard.press("Escape");
  await expect(page.getByText(/^Added to bag:/)).toBeVisible();
  await expect(page.getByRole("button", { name: new RegExp(`Bag, ${max} items?`) })).toBeVisible();

  // When stock ≤ 10, the bag now holds all of it, so nothing more can be added. Survives reload.
  if (max < 10) {
    await page.reload();
    await page.getByRole("button", { name: "L", exact: true }).click();
    await expect(page.getByTestId("stock-status")).toHaveText("All available stock is in your bag");
    await expect(page.getByRole("button", { name: "Add to bag" })).toBeDisabled();
  }
});

test("gallery zoom, size guide, related and recently viewed", async ({ page }) => {
  await page.goto("/products/oval-logo-tee");
  await page.getByRole("button", { name: "Zoom in" }).click();
  await expect(page.getByRole("button", { name: "Zoom out" })).toBeVisible();

  await page.getByRole("button", { name: "Size guide" }).click();
  const table = page.getByRole("dialog", { name: "Size guide" }).getByRole("table");
  await expect(table).toBeVisible();
  // B9: the table is generated from the product's own fit chart.
  await expect(table.getByRole("columnheader", { name: "Chest (cm)" })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("button", { name: "Find my size" })).toBeVisible();

  await expect(page.getByRole("heading", { name: "You may also like" })).toBeVisible();
  await page.goto("/products/coach-jacket");
  await expect(page.getByRole("region", { name: "Recently viewed" }).getByText("Oval Logo Tee")).toBeVisible();
});

test("unknown product 404s", async ({ page }) => {
  // First hit on an unknown slug streams the 404 page with status 200 + noindex (Cache Components).
  await page.goto(`/products/nope-${Date.now()}`);
  await expect(page.getByRole("heading", { name: "404" })).toBeVisible();
  await expect(page.locator('meta[name="robots"]').first()).toHaveAttribute("content", /noindex/);
});

test("a product without sizes has no size guide and no Find my size", async ({ page }) => {
  await page.goto("/products/crossbody-bag");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await expect(page.getByRole("button", { name: "Size guide" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Find my size" })).toHaveCount(0);
});
