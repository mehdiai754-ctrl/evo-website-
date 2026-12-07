import "server-only";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";

// Server-side writes over DATABASE_URL (bypasses RLS) — only after requireAdmin or checkout validation.
export const db = drizzle(postgres(process.env.DATABASE_URL!, { prepare: false }));
