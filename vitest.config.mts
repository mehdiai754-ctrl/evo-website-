import { defineConfig } from "vitest/config";
import { loadEnv } from "vite";
import { fileURLToPath } from "node:url";

export default defineConfig({
  // "server-only" throws outside a React Server bundle; integration tests import server modules directly.
  resolve: { alias: { "@": fileURLToPath(new URL("./src", import.meta.url)), "server-only": fileURLToPath(new URL("./node_modules/server-only/empty.js", import.meta.url)) } },
  // `npm test` stays unit-only; integration tests (local Supabase) run with `npm run test:integration`.
  test: { include: ["tests/unit/**/*.test.ts", "tests/integration/**/*.test.ts"], exclude: process.argv.includes("tests/integration") ? [] : ["tests/integration/**"], env: loadEnv("", process.cwd(), "") },
});
