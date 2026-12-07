import { expect, test } from "@playwright/test";

const cards = (page: import("@playwright/test").Page) => page.locator("main ul.grid > li");

test("shop: filters and sort live in the URL and survive reload", async ({ page }) => {
  await page.goto("/shop");
  await expect(cards(page).first()).toBeVisible(); // the grid streams in on a cache miss
  const total = await cards(page).count();
  expect(total).toBeGreaterThan(0);

  await page.getByRole("button", { name: /^Filter/ }).click();
  const sheet = page.getByRole("dialog", { name: "Filter" });
  await sheet.getByRole("group", { name: "Size" }).getByText("M", { exact: true }).click();
  await expect(page).toHaveURL(/size=M/);
  await sheet.getByRole("group", { name: "Price" }).getByText("100 – 200 TND").click();
  await expect(page).toHaveURL(/price=100-200/);
  await sheet.getByText("In stock only").click();
  await expect(page).toHaveURL(/stock=1/);
  await page.keyboard.press("Escape");

  await page.getByLabel("Sort").selectOption("price_desc");
  await expect(page).toHaveURL(/sort=price_desc/);
  const filtered = await cards(page).count();

  await page.reload();
  await expect(page.getByLabel("Sort")).toHaveValue("price_desc");
  await expect(cards(page)).toHaveCount(filtered);
  await expect(page.getByRole("button", { name: "Filter (3)" })).toBeVisible();

  await page.getByRole("button", { name: "Filter (3)" }).click();
  await page.getByRole("dialog", { name: "Filter" }).getByRole("button", { name: "Clear all" }).click();
  await expect(page).toHaveURL(/\/shop$/);
});

test("shop: load more, then reload keeps the page", async ({ page }) => {
  await page.goto("/shop");
  await expect(cards(page)).toHaveCount(12);
  await page.getByRole("link", { name: "Load more" }).click();
  await expect(page).toHaveURL(/page=2/);
  await expect(cards(page)).toHaveCount(24);
  await page.reload();
  await expect(cards(page)).toHaveCount(24);
});

test("collection page scopes products and 404s unknown slugs", async ({ page }) => {
  await page.goto("/collections/sale");
  await expect(page.getByRole("heading", { level: 1, name: "Sale" })).toBeVisible();
  await expect(cards(page).first()).toBeVisible();
  // First hit on an unknown slug streams the 404 page with status 200 + noindex (Cache Components).
  await page.goto(`/collections/nope-${Date.now()}`);
  await expect(page.getByRole("heading", { name: "404" })).toBeVisible();
  await expect(page.locator('meta[name="robots"]').first()).toHaveAttribute("content", /noindex/);
});

test("quick view opens product summary", async ({ page }) => {
  await page.goto("/shop");
  const first = cards(page).first();
  await first.hover();
  await first.getByRole("button", { name: "Quick view" }).click();
  const dialog = page.getByRole("dialog", { name: /^Quick view:/ });
  await expect(dialog.getByRole("link", { name: "View full details" })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
});

test("search: suggestions, results and empty state", async ({ page }) => {
  await page.goto("/search");
  const box = page.getByRole("searchbox", { name: "Search products" });
  await box.fill("hoodie");
  await expect(page.getByRole("link", { name: /Nightshift Hoodie/ })).toBeVisible();
  await box.press("Enter");
  await expect(page).toHaveURL(/\/search\?q=hoodie/);
  await expect(cards(page).first()).toBeVisible();

  await page.goto("/search?q=zzzz");
  await expect(page.getByText("Nothing matches")).toBeVisible();
});
