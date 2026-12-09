import "server-only";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";

// Server-side writes over DATABASE_URL (bypasses RLS) — only after requireAdmin or checkout validation.
// Serverless: a frozen Netlify instance wakes with dead pooled sockets and a query on one hangs until the 30 s function timeout.
// idle_timeout drops sockets before reuse after a freeze, max_lifetime caps their age, connect_timeout fails fast instead of hanging.
export const db = drizzle(postgres(process.env.DATABASE_URL!, { prepare: false, idle_timeout: 20, max_lifetime: 60 * 5, connect_timeout: 10 }));
