import { expect, test, type Page } from "@playwright/test";

// Own client IP per project: with admin.spec's orders, one shared IP passed the 5 orders / 10 min limit and flaked the suite.
test.use({ extraHTTPHeaders: async ({ isMobile }, provide) => provide({ "x-nf-client-connection-ip": isMobile ? "203.0.113.31" : "203.0.113.30" }) });

// Orders placed here decrement in-memory stock on the dev server, so the size is picked from whatever is still available.
async function addToBag(page: Page, slug = "oval-logo-tee") {
  await page.goto(`/products/${slug}`);
  await page.getByRole("group", { name: /^Size/ }).locator("button[aria-pressed]:not([disabled])").first().click();
  await page.getByRole("button", { name: "Add to bag" }).click();
  await expect(page.getByText(/^Added to bag:/)).toBeVisible();
}

// A new phone each run so the first-order code is valid.
const phone = () => `2${String(Math.floor(Math.random() * 1e7)).padStart(7, "0")}`;

test("full sample purchase: product → bag drawer → checkout with promo → confirmation → tracking", async ({ page }) => {
  await addToBag(page);
  await page.getByRole("button", { name: "Cart, 1 item" }).click();
  const drawer = page.getByRole("dialog", { name: "Your bag" });
  await expect(drawer.getByText("Oval Logo Tee")).toBeVisible();
  await drawer.getByRole("link", { name: "Checkout" }).click();

  await expect(page.getByRole("heading", { level: 1, name: "Checkout" })).toBeVisible();
  const tel = phone();
  await page.getByLabel("Full name").fill("Amira Trabelsi");
  await page.getByLabel("Phone").fill(tel);
  await page.getByLabel("Governorate").selectOption({ label: "Sfax" });
  await page.getByLabel("City").fill("Sfax");
  await page.getByLabel("Address", { exact: true }).fill("14 Avenue Habib Bourguiba");
  await page.getByLabel("Promo code").fill("welcome10");
  await page.getByRole("button", { name: "Apply" }).click();
  await expect(page.getByText("— applied")).toBeVisible();
  await expect(page.getByText("Discount (WELCOME10)")).toBeVisible();
  await page.getByRole("checkbox", { name: /I accept the terms/ }).check();
  await page.getByRole("button", { name: /^Place order/ }).click();

  await expect(page).toHaveURL(/\/order-confirmation\/EVO-[A-Z0-9]{8}\?t=/);
  await expect(page.getByRole("heading", { level: 1, name: "Order placed" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Cart, 0 items" })).toBeVisible();
  const reference = (await page.getByText(/Your reference is/).textContent())!.match(/EVO-[A-Z0-9]{8}/)![0];

  // The confirmation needs its token. (Streamed under Suspense, so the 404 page arrives with status 200.)
  await page.goto(`/order-confirmation/${reference}?t=wrong`);
  await expect(page.getByRole("heading", { level: 1, name: "404" })).toBeVisible();
  await expect(page.getByRole("heading", { level: 1, name: "Order placed" })).toHaveCount(0);
  await expect(page.getByText(reference)).toHaveCount(0);

  await page.goto("/track-order");
  await page.getByLabel("Order reference").fill(reference.toLowerCase());
  await page.getByLabel("Phone").fill(`+216 ${tel}`);
  await page.getByRole("button", { name: "Track" }).click();
  await expect(page.getByRole("heading", { name: "Awaiting confirmation" })).toBeVisible();
  await expect(page.getByText("14 Avenue Habib Bourguiba")).toHaveCount(0); // never the address

  await page.getByLabel("Phone").fill("99 999 999");
  await page.getByRole("button", { name: "Track" }).click();
  await expect(page.getByText(/could not find an order/)).toBeVisible();
});

test("checkout shows field errors and refuses to place an invalid order", async ({ page }) => {
  await addToBag(page);
  await page.goto("/checkout");
  await page.getByLabel("Phone").fill("123");
  await page.getByLabel("Phone").blur();
  await expect(page.getByText("Enter a valid Tunisian phone number (8 digits).")).toBeVisible();
  await page.getByRole("button", { name: /^Place order/ }).click();
  await expect(page.getByText("Please check the highlighted fields.")).toBeVisible();
  await expect(page.getByText("Enter your full name.")).toBeVisible();
  await expect(page.getByText("You must accept the terms.")).toBeVisible();
  await expect(page).toHaveURL(/\/checkout$/);
});

test("bag page: quantity, shipping estimate, invalid promo and remove", async ({ page }) => {
  await addToBag(page);
  await page.goto("/cart");
  await expect(page.getByText("Choose a governorate", { exact: true }).last()).toBeVisible();
  await page.getByLabel("Estimate shipping").selectOption({ label: "Tunis" });
  await expect(page.getByText(/Delivery in 1–2 business days/)).toBeVisible();

  const qty = page.getByRole("main").getByLabel(/^Quantity, Oval Logo Tee/); // the closed drawer holds the same lines
  if ((await qty.locator("option").count()) > 1) {
    await qty.selectOption("2");
    await expect(page.getByRole("button", { name: "Cart, 2 items" })).toBeVisible();
  }

  await page.getByLabel("Promo code").fill("SUMMER26");
  await page.getByRole("button", { name: "Apply" }).click();
  await expect(page.getByText("— This code is no longer active.")).toBeVisible();

  await page.getByRole("main").getByRole("button", { name: /^Remove Oval Logo Tee/ }).click();
  await expect(page.getByRole("main").getByText("Your bag is empty.")).toBeVisible();
});
