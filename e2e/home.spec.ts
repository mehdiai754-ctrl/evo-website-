import { expect, test } from "@playwright/test";

test("homepage renders every seeded section", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1, name: "Nightshift" })).toBeVisible();
  for (const name of ["Shop by collection", "New in", "Best sellers", "Featured", "After dark, in Tunis", "Underground roots, editorial eye."]) {
    await expect(page.getByRole("heading", { level: 2, name })).toBeAttached();
  }
  await expect(page.getByRole("link", { name: "Open lookbook →" })).toHaveAttribute("href", "/lookbook/nightshift-aw26");
  await expect(page.locator('a[href^="/products/"]').first()).toBeAttached();
});

test("homepage never scrolls sideways", async ({ page }) => {
  await page.goto("/");
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(page.viewportSize()!.width);
});
