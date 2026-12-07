import { defineConfig } from "drizzle-kit";

// Schema is owned by supabase/migrations; Drizzle only pulls it (PLAN.md §4). Run: npm run db:pull
export default defineConfig({
  dialect: "postgresql",
  out: "./src/server/db",
  schemaFilter: ["public"],
  dbCredentials: { url: process.env.DATABASE_URL ?? "postgresql://postgres:postgres@127.0.0.1:55422/postgres" },
});
