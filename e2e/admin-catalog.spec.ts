import { expect, test } from "@playwright/test";
import { OWNER_STATE } from "./accounts";

test.use({ storageState: OWNER_STATE });

// A real 1×1 PNG: the upload checks magic bytes, not the file name.
const PNG = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==", "base64");

// F9/B3 "Done when": every admin route works; saves persist in Supabase and reach the storefront. Data is shared across projects and runs, so names are unique per run.
const ROUTES: [string, string][] = [
  ["Products", "Products"], ["Inventory", "Inventory"], ["Collections", "Collections"], ["Homepage", "Homepage"],
  ["Lookbooks", "Lookbooks & campaigns"], ["Media", "Media"], ["Analytics", "Analytics"], ["Settings", "Settings"],
];

test("every F9 admin route is reachable from the sidebar and settings", async ({ page, isMobile }) => {
  await page.goto("/admin/dashboard");
  const nav = page.getByRole("navigation", { name: "Admin" });
  for (const [link, h1] of ROUTES) {
    if (isMobile) await page.getByRole("button", { name: "Open menu" }).click(); // the sheet closes on each link click
    await nav.getByRole("link", { name: link, exact: true }).click();
    await expect(page.getByRole("heading", { level: 1, name: h1 })).toBeVisible();
  }
  for (const [link, h1] of [["Store", "Store"], ["Shipping", "Shipping"], ["Meta Pixel", "Meta Pixel"], ["Google Analytics", "Google Analytics"]]) {
    await page.goto("/admin/settings");
    await page.getByRole("link", { name: new RegExp(`^${link} →`) }).click();
    await expect(page.getByRole("heading", { level: 1, name: h1 })).toBeVisible();
  }
  for (const [url, h1] of [["/admin/products/new", "New product"], ["/admin/collections/new", "New collection"], ["/admin/lookbook/new", "New lookbook"]]) {
    await page.goto(url);
    await expect(page.getByRole("heading", { level: 1, name: h1 })).toBeVisible();
  }
  await expect(page.locator('meta[name="robots"]').first()).toHaveAttribute("content", /noindex/);
});

test("create a product, see it in the store, duplicate it, and find its stock in the ledger", async ({ page }) => {
  const tag = `${Date.now()}`.slice(-7);
  const name = `Demo Hoodie ${tag}`;
  await page.goto("/admin/products/new");
  await page.getByRole("button", { name: "Create product" }).click();
  await expect(page.getByText("Please check the highlighted fields.")).toBeVisible(); // empty form is rejected

  await page.getByLabel("Name", { exact: true }).fill(name);
  await page.getByLabel("Category").fill("Tops");
  await page.getByLabel("Status").selectOption("published");
  await page.getByLabel("Description", { exact: true }).fill("Brushed fleece hoodie.");
  await page.getByLabel("Price (TND)").fill("189");
  await page.getByLabel("SKU, variant 1").fill(`DEMO-${tag}-M`);
  await page.getByLabel("Colour, variant 1").fill("Black");
  await page.getByLabel("Size, variant 1").fill("M");
  await page.getByLabel("Stock, variant 1").fill("6");
  await page.getByRole("checkbox", { name: "Essentials" }).check();
  await page.getByLabel("SEO title (optional)").fill(`${name} | EVO`);
  await page.locator('input[type="file"]').setInputFiles({ name: "hoodie.png", mimeType: "image/png", buffer: PNG });
  await expect(page.getByRole("img", { name: "hoodie" })).toHaveAttribute("src", /\/storage\/v1\/object\/public\/product-images\//);
  await page.locator('input[type="file"]').setInputFiles({ name: "fake.png", mimeType: "image/png", buffer: Buffer.from("<svg onload=alert(1)>") });
  await expect(page.getByText("fake.png: use JPEG, PNG, WebP or AVIF (MP4 or WebM for video).")).toBeVisible();
  await page.getByRole("button", { name: "Create product" }).click();
  await expect(page.getByRole("heading", { level: 1, name })).toBeVisible();
  await expect(page.getByText("Saved.", { exact: true })).toBeVisible();

  await page.goto(`/products/demo-hoodie-${tag}`);
  await expect(page.getByRole("heading", { level: 1, name })).toBeVisible();
  await expect(page).toHaveTitle(new RegExp(`${name} \\| EVO`));
  await expect(page.locator("main img").first()).toHaveAttribute("src", /product-images/); // served through next/image from Storage

  await page.goto("/admin/products");
  await page.getByLabel("Search").fill(tag);
  await page.getByRole("button", { name: "Apply" }).click();
  await page.getByRole("link", { name }).click();
  await page.getByRole("button", { name: "Duplicate" }).click();
  await expect(page.getByRole("heading", { level: 1, name: `${name} (copy)` })).toBeVisible();
  await expect(page.getByText(/Draft copy created/)).toBeVisible();

  await page.goto(`/admin/inventory?q=DEMO-${tag}-M`);
  const ledger = page.getByRole("table", { name: "Movement ledger" });
  await expect(ledger.getByRole("row").filter({ hasText: `DEMO-${tag}-M` }).filter({ hasText: "Restock" })).toContainText("+6");
});

test("inventory adjustment is recorded and cannot go negative", async ({ page }) => {
  await page.goto("/admin/inventory?q=EVO-P01");
  const adjust = page.getByRole("link", { name: /^Adjust EVO-P01-/ }).first();
  const variantId = new URL((await adjust.getAttribute("href"))!, "http://x").searchParams.get("variant")!;
  await adjust.click();
  await expect(page.getByLabel("Variant")).toHaveValue(variantId); // the form remounts for the chosen variant: wait before typing
  await page.getByLabel("Change (units)").fill("-100000");
  await page.getByRole("button", { name: "Record movement" }).click();
  await expect(page.getByText("Too large.")).toBeVisible();
  await page.getByLabel("Change (units)").fill("3");
  await page.getByLabel("Note (optional)").fill("e2e restock");
  await page.getByRole("button", { name: "Record movement" }).click();
  await expect(page.getByText(/^Stock updated: now \d+\.$/)).toBeVisible();
  await expect(page.getByRole("table", { name: "Movement ledger" }).getByText("e2e restock").first()).toBeVisible();
});

test("homepage editor changes show on the storefront homepage", async ({ page }, info) => {
  // One shared hero row: parallel projects would overwrite each other's title, so only one project runs this.
  test.skip(info.project.name !== "desktop", "shared homepage state");
  const title = `Night ${Date.now()}`.slice(0, 20);
  await page.goto("/admin/homepage");
  const hero = page.getByRole("listitem").filter({ hasText: /\d+\. Hero/ });
  await hero.getByText(/Edit/).click();
  await hero.getByLabel("Title").fill(title);
  await hero.getByRole("button", { name: "Save section" }).click();
  await expect(hero.getByText("Saved — live on the homepage.")).toBeVisible();
  await page.goto("/");
  await expect(page.getByRole("heading", { name: title })).toBeVisible();

  // Hide then show again the brand story section.
  await page.goto("/admin/homepage");
  await page.getByRole("button", { name: /^Hide \d+\. Brand story$/ }).click();
  await expect(page.getByRole("button", { name: /^Show \d+\. Brand story$/ })).toBeVisible();
  await page.goto("/");
  await expect(page.getByText("Underground roots, editorial eye.")).toHaveCount(0);
  await page.goto("/admin/homepage");
  await page.getByRole("button", { name: /^Show \d+\. Brand story$/ }).click();
  await expect(page.getByRole("button", { name: /^Hide \d+\. Brand story$/ })).toBeVisible();

  // Put the seed title back: other specs expect the "Nightshift" hero.
  const heroAgain = page.getByRole("listitem").filter({ hasText: /\d+\. Hero/ });
  await heroAgain.getByText(/Edit/).click();
  await heroAgain.getByLabel("Title").fill("Nightshift");
  await heroAgain.getByRole("button", { name: "Save section" }).click();
  await expect(heroAgain.getByText("Saved — live on the homepage.")).toBeVisible();
});

test("collections, lookbooks and settings forms save and validate", async ({ page }) => {
  const tag = `${Date.now()}`.slice(-6);
  await page.goto("/admin/collections/new");
  await page.getByLabel("Name").fill(`Capsule ${tag}`);
  await page.getByLabel("Status").selectOption("published");
  await page.getByRole("checkbox", { name: "Oval Logo Tee" }).check();
  await page.getByRole("button", { name: "Create collection" }).click();
  await expect(page.getByRole("heading", { level: 1, name: `Capsule ${tag}` })).toBeVisible();
  await page.goto(`/collections/capsule-${tag}`);
  await expect(page.getByRole("heading", { level: 1, name: `Capsule ${tag}` })).toBeVisible();

  await page.goto("/admin/lookbook/new");
  await page.getByLabel("Title").fill(`Spring ${tag}`);
  await page.getByLabel("Kind").selectOption("campaign");
  await page.getByRole("button", { name: "Create lookbook" }).click();
  await expect(page.getByRole("heading", { level: 1, name: `Spring ${tag}` })).toBeVisible();

  await page.goto("/admin/marketing/meta-pixel");
  await page.getByLabel("Pixel ID").fill(""); // the other project may already have saved one
  await page.getByRole("checkbox", { name: "Enable Meta Pixel" }).check();
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page.getByText("Add the Pixel ID to enable it.").first()).toBeVisible();
  await page.getByLabel("Pixel ID").fill("123456789012345");
  await page.getByRole("checkbox", { name: "Enable Meta Pixel" }).check();
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page.getByText("Saved.", { exact: true })).toBeVisible();

  await page.goto("/admin/settings/shipping");
  const zone = page.getByRole("region", { name: "Grand Tunis" });
  await zone.getByLabel("Delivery time").fill("");
  await zone.getByRole("button", { name: "Save Grand Tunis" }).click();
  await expect(zone.getByText("Please check the highlighted fields.")).toBeVisible();
  await zone.getByLabel("Delivery time").fill("1–2 business days");
  await zone.getByRole("button", { name: "Save Grand Tunis" }).click();
  await expect(zone.getByText("Saved.", { exact: true })).toBeVisible();

  await page.goto("/admin/analytics");
  await expect(page.getByText("store orders")).toBeVisible();
  await expect(page.getByRole("table", { name: "Sales by category" })).toBeVisible();
});

// B9: each product has its own fit chart in the product form. An incomplete chart saves with a warning and never blocks.
test("product fit chart: saves partial with a warning, complete clears it, None opts out", async ({ page }, info) => {
  test.skip(info.project.name !== "desktop", "shared data: one project is enough");
  const tag = `${Date.now()}`.slice(-7);
  const name = `Demo Hoodie ${tag}`;
  const warning = (sizes: string) => page.getByText(`Find my size is hidden on this product: measurements missing for sizes ${sizes}.`);
  const cell = (size: string, label: string) => page.getByRole("textbox", { name: `${size} ${label} (cm)`, exact: true });
  const save = async () => {
    await page.getByRole("button", { name: /^(Create|Save) product$/ }).click();
    await expect(page.getByText("Saved.", { exact: true })).toBeVisible();
  };

  await page.goto("/admin/products/new");
  await page.getByLabel("Name", { exact: true }).fill(name);
  await page.getByLabel("Category").fill("Tops");
  await page.getByLabel("Description", { exact: true }).fill("Fit chart test.");
  await page.getByLabel("Price (TND)").fill("100");
  for (const [i, size] of [[1, "S"], [2, "M"]] as const) {
    if (i === 2) await page.getByRole("button", { name: "Add variant" }).click();
    await page.getByLabel(`SKU, variant ${i}`).fill(`DEMO-${tag}-${size}`);
    await page.getByLabel(`Colour, variant ${i}`).fill("Black");
    await page.getByLabel(`Size, variant ${i}`).fill(size);
  }
  await save();
  await expect(warning("S, M")).toBeVisible();

  await cell("S", "Chest").fill("96,5");
  await cell("S", "Shoulders").fill("44");
  await cell("M", "Chest").fill("102");
  await save();
  await expect(warning("M")).toBeVisible();
  await expect(cell("S", "Chest")).toHaveValue("96.5");

  await cell("M", "Shoulders").fill("46");
  await save();
  await expect(page.getByText(/Find my size is hidden/)).toHaveCount(0);
  await page.goto(`/admin/products?q=${encodeURIComponent(name)}`);
  await expect(page.getByText("Fit chart missing")).toHaveCount(0);
  await page.getByRole("link", { name }).click();

  await page.getByRole("button", { name: "Add variant" }).click();
  await page.getByLabel("SKU, variant 3").fill(`DEMO-${tag}-L`);
  await page.getByLabel("Size, variant 3").fill("L");
  await save();
  await expect(warning("L")).toBeVisible();
  await page.goto(`/admin/products?q=${encodeURIComponent(name)}`);
  await expect(page.getByText("Fit chart missing")).toBeVisible();
  await page.getByRole("link", { name }).click();

  await page.getByLabel("Garment type").selectOption("none");
  await expect(cell("S", "Chest")).toHaveCount(0);
  await save();
  await expect(page.getByText(/Find my size is hidden/)).toHaveCount(0);
});
