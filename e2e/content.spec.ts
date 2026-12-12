import { expect, test } from "@playwright/test";

test("lookbook index → story → shop the look", async ({ page }) => {
  await page.goto("/lookbook");
  await page.getByRole("link", { name: /Nightshift — AW26/ }).click();
  await expect(page).toHaveURL(/\/lookbook\/nightshift-aw26$/);
  await expect(page.getByRole("heading", { level: 1, name: "Nightshift — AW26" })).toBeVisible();
  const shop = page.getByRole("region", { name: "Shop the look" });
  await expect(shop.getByRole("link")).toHaveCount(4);
  await shop.getByRole("link").first().click();
  await expect(page).toHaveURL(/\/products\//);
});

// A never-seen slug streams the 404 page with status 200 + noindex on first hit (Cache Components), so assert those.
test("unknown lookbook and policy slugs show the 404 page, noindex", async ({ page }) => {
  for (const path of [`/lookbook/nope-${Date.now()}`, "/policies/constructor"]) {
    await page.goto(path);
    await expect(page.getByRole("heading", { name: "404" })).toBeVisible();
    await expect(page.locator('meta[name="robots"]').first()).toHaveAttribute("content", /noindex/);
  }
});

test("info pages render", async ({ page }) => {
  for (const [path, h1] of [["/about", "Underground roots, editorial eye."], ["/faq", "FAQ"], ["/policies/shipping", "Shipping"], ["/policies/returns", "Returns"], ["/policies/privacy", "Privacy"], ["/policies/terms", "Terms"]]) {
    await page.goto(path);
    await expect(page.getByRole("heading", { level: 1, name: h1 })).toBeVisible();
  }
  await page.goto("/faq");
  await page.getByText("Can I pay cash on delivery?").click();
  await expect(page.getByText(/Yes, everywhere/)).toBeVisible();
});

test("contact form validates then shows the demo notice", async ({ page }) => {
  await page.goto("/contact");
  await page.getByRole("button", { name: "Send message" }).click();
  await expect(page.getByRole("status")).toHaveCount(0); // native required blocks submit
  await page.getByLabel("Name").fill("Amira");
  await page.getByLabel("Email").fill("amira@example.com");
  await page.getByLabel("Message").fill("Do you restock the oval tee?");
  await page.getByRole("button", { name: "Send message" }).click();
  await expect(page.getByRole("status")).toContainText("nothing was sent");
});

test("product page: canonical, Open Graph and JSON-LD", async ({ page }) => {
  await page.goto("/products/oval-logo-tee?ref=x");
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", /\/products\/oval-logo-tee$/);
  await expect(page.locator('meta[property="og:site_name"]')).toHaveAttribute("content", "EVO");
  await expect(page.locator('meta[property="og:image"]').first()).toHaveAttribute("content", /^https?:\/\//);
  // The layout adds an Organization block site-wide; the product's own block is in main.
  const ld = JSON.parse((await page.locator('#main script[type="application/ld+json"]').textContent()) ?? "[]");
  expect(ld[0]).toMatchObject({ "@type": "Product", name: "Oval Logo Tee", offers: { priceCurrency: "TND" } });
  expect(ld[0].offers.price).toMatch(/^\d+\.\d{3}$/);
  expect(ld[1]["@type"]).toBe("BreadcrumbList");
});

test("filtered shop canonicalises to /shop", async ({ page }) => {
  await page.goto("/shop?size=M&sort=price_asc");
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", /\/shop$/);
});

test("sitemap and robots", async ({ request }) => {
  const sitemap = await (await request.get("/sitemap.xml")).text();
  for (const p of ["/lookbook/nightshift-aw26", "/products/oval-logo-tee", "/policies/terms", "/collections/essentials"]) expect(sitemap).toContain(p);
  expect(sitemap).not.toContain("/checkout");
  const robots = await (await request.get("/robots.txt")).text();
  expect(robots).toContain("Disallow: /checkout");
  expect(robots).toMatch(/Sitemap: https?:\/\/.+\/sitemap\.xml/);
});
