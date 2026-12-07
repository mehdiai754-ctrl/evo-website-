import { defineConfig, devices } from "@playwright/test";

export default defineConfig({
  testDir: "e2e",
  use: { baseURL: "http://localhost:3000" },
  // One local server and one shared database for every browser. With 2 workers an admin action + redirect took 4–7 s (0.2 s alone)
  // and runs hit timeouts; 1 worker is slower but stable.
  workers: 1,
  // Saves and filter navigations wait on the local Supabase stack (Docker).
  expect: { timeout: 20_000 },
  // e2e writes to the local Supabase database: remove what earlier runs left, and what this run leaves.
  globalSetup: "./e2e/cleanup.ts",
  globalTeardown: "./e2e/cleanup.ts",
  webServer: { command: "npm run dev", url: "http://localhost:3000", reuseExistingServer: true },
  projects: [
    // Admin tests need the local Supabase stack (npx supabase start) and .env.local.
    { name: "setup", testMatch: /auth\.setup\.ts/ },
    { name: "desktop", use: { ...devices["Desktop Chrome"] }, dependencies: ["setup"] },
    { name: "mobile", use: { ...devices["Pixel 7"] }, dependencies: ["setup"] },
  ],
});
