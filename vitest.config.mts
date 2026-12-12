import { defineConfig } from "vitest/config";
import { loadEnv } from "vite";
import { fileURLToPath } from "node:url";

const env = loadEnv("", process.cwd(), "");
// Integration tests write data and create an owner login with a committed password: never against a hosted project.
if (process.argv.includes("tests/integration")) for (const name of ["DATABASE_URL", "NEXT_PUBLIC_SUPABASE_URL"]) {
  let host = "";
  try { host = new URL(env[name] ?? "").hostname; } catch {}
  if (!["127.0.0.1", "localhost", "[::1]"].includes(host)) throw new Error(`Integration tests refuse to run: ${name} is not the local stack.`);
}

export default defineConfig({
  // "server-only" throws outside a React Server bundle; integration tests import server modules directly.
  resolve: { alias: { "@": fileURLToPath(new URL("./src", import.meta.url)), "server-only": fileURLToPath(new URL("./node_modules/server-only/empty.js", import.meta.url)) } },
  // `npm test` stays unit-only; integration tests (local Supabase) run with `npm run test:integration`.
  test: { include: ["tests/unit/**/*.test.ts", "tests/integration/**/*.test.ts"], exclude: process.argv.includes("tests/integration") ? [] : ["tests/integration/**"], env,
    globalSetup: process.argv.includes("tests/integration") ? ["tests/integration/setup.ts"] : [] },
});
