import { expect, test, type Page } from "@playwright/test";
import postgres from "postgres";

// B7: nothing is tracked before consent; Purchase fires once. Provider scripts are stubbed, so nothing reaches Google or Meta:
// the stub GA4 keeps window.dataLayer, the stub Pixel keeps window.fbq.queue, and the test reads those.
const PIXEL = "1234567890123456", GA4 = "G-E2ETEST1"; // e2e/cleanup.ts resets exactly these
const TRACKERS = /googletagmanager\.com|google-analytics\.com|connect\.facebook\.net|facebook\.com\/tr/;

test.skip(({ isMobile }) => isMobile, "one browser is enough, and each run places an order (5 per 10 min per IP)");
// Its own client IP, so this order does not count against the other checkout tests' 5 orders / 10 min limit.
test.use({ extraHTTPHeaders: { "x-nf-client-connection-ip": "203.0.113.7" } });

let sql: postgres.Sql;
async function revalidate() {
  await fetch("http://localhost:3000/api/revalidate", { method: "POST", headers: { "x-revalidate-secret": process.env.REVALIDATE_SECRET ?? "" } });
}
// Overwrites any local Pixel/GA4 setting for the run (the dev DB only; cleanup refuses non-local databases).
test.beforeAll(async () => {
  try { process.loadEnvFile(".env.local"); } catch {}
  sql = postgres(process.env.DATABASE_URL!, { prepare: false });
  for (const [key, value] of [["analytics.meta", { enabled: true, pixelId: PIXEL }], ["analytics.ga4", { enabled: true, measurementId: GA4 }]] as const) {
    await sql`insert into public.store_settings (key, value) values (${key}, ${sql.json(value)}) on conflict (key) do update set value = excluded.value`;
  }
  await revalidate();
});
test.afterAll(async () => {
  // Back to the seed values (never delete: pgTAP and the admin pages expect both rows).
  await sql`update public.store_settings set value = case key when 'analytics.meta' then '{"enabled":false,"pixelId":""}'::jsonb else '{"enabled":false,"measurementId":""}'::jsonb end
    where key like 'analytics.%' and (value->>'pixelId' = ${PIXEL} or value->>'measurementId' = ${GA4})`;
  await sql.end();
  await revalidate();
});

const events = (page: Page) => page.evaluate(() => ({
  ga4: ((window as unknown as { dataLayer?: IArguments[] }).dataLayer ?? []).map((a) => Array.from(a)).filter((a) => a[0] === "event").map((a) => a[1] as string),
  meta: ((window as unknown as { fbq?: { queue: IArguments[] } }).fbq?.queue ?? []).map((a) => Array.from(a)).filter((a) => a[0] === "track").map((a) => a[1] as string),
}));

test("no tracker before consent; after consent the funnel is tracked and Purchase fires once", async ({ page }) => {
  const hits: string[] = [];
  await page.route(TRACKERS, (route) => { hits.push(route.request().url()); return route.fulfill({ contentType: "text/javascript", body: "" }); });

  await page.goto("/products/oval-logo-tee");
  await page.getByRole("group", { name: /^Size/ }).locator("button[aria-pressed]:not([disabled])").first().click();
  await page.getByRole("button", { name: "Add to bag" }).click();
  await expect(page.getByRole("dialog", { name: "Your bag" }).getByRole("status")).toHaveText(/^Added to bag:/);
  await page.keyboard.press("Escape"); // close the bag drawer that opened on add
  expect(hits).toEqual([]);
  expect(await events(page)).toEqual({ ga4: [], meta: [] });

  await page.getByRole("region", { name: "Cookie consent" }).getByRole("button", { name: "Accept all" }).click();
  await expect.poll(() => hits.length).toBe(2); // gtag.js + fbevents.js, once each
  await expect.poll(async () => (await events(page)).ga4).toContain("page_view");
  expect((await events(page)).meta).toContain("PageView");

  await page.goto("/checkout");
  await expect.poll(async () => (await events(page)).ga4).toContain("begin_checkout");
  await page.getByLabel("Full name").fill("Amira Trabelsi");
  await page.getByLabel("Phone").fill(`2${String(Math.floor(Math.random() * 1e7)).padStart(7, "0")}`);
  await page.getByLabel("Governorate").selectOption({ label: "Tunis" });
  await page.getByLabel("City").fill("Tunis");
  await page.getByLabel("Address", { exact: true }).fill("1 Rue de Test");
  await page.getByRole("button", { name: /^Place order/ }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Order placed" })).toBeVisible();

  await expect.poll(async () => (await events(page)).ga4.filter((e) => e === "purchase")).toHaveLength(1);
  const purchase = await page.evaluate(() => Array.from((window as unknown as { fbq: { queue: IArguments[] } }).fbq.queue).map((a) => Array.from(a)).find((a) => a[1] === "Purchase"));
  const reference = page.url().match(/EVO-[A-Z0-9]{8}/)![0];
  expect(purchase?.[3]).toEqual({ eventID: reference });
  expect(JSON.stringify(purchase)).not.toMatch(/Amira|Rue de Test/); // no customer data
  expect(page.url()).not.toContain("t="); // the order token left the address bar before any provider read it

  const url = page.url();
  await page.reload();
  await expect(page.getByRole("heading", { level: 1, name: "Order placed" })).toBeVisible();
  await expect.poll(async () => (await events(page)).ga4).toContain("page_view");
  expect((await events(page)).ga4).not.toContain("purchase");
  expect((await events(page)).meta).not.toContain("Purchase");

  // A fresh browser session (no sessionStorage guard) with the link: the server-side claim alone stops it.
  const other = await page.context().browser()!.newPage();
  await other.context().addCookies((await page.context().cookies()).filter((c) => c.name === "evo_consent" || c.name === "evo_order_token"));
  await other.route(TRACKERS, (route) => route.fulfill({ contentType: "text/javascript", body: "" }));
  await other.goto(url);
  await expect(other.getByRole("heading", { level: 1, name: "Order placed" })).toBeVisible();
  await expect.poll(async () => (await events(other)).ga4).toContain("page_view");
  expect((await events(other)).ga4).not.toContain("purchase");
  await other.close();
});
