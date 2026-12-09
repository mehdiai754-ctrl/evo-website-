import "server-only";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";

// Server-side writes over DATABASE_URL (bypasses RLS) — only after requireAdmin or checkout validation.
// Serverless (PLAN.md: max 1 connection per function): Netlify freezes an instance right after the response, and its in-flight
// queries keep their Supavisor connections busy until the instance dies. At max 10, two frozen instances drained the ~15-connection
// pool and every other request waited out the 30 s function timeout. max_pipeline: 1 because the build hung
// with queries pipelined on one connection through the transaction pooler (works direct, locally). idle_timeout / max_lifetime / connect_timeout drop stale sockets.
export const db = drizzle(postgres(process.env.DATABASE_URL!, { prepare: false, max: 1, max_pipeline: 1, idle_timeout: 20, max_lifetime: 60 * 5, connect_timeout: 10 }));
