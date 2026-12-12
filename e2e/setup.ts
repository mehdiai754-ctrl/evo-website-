// Playwright globalSetup: clean up earlier runs (cleanup.ts), then load the test catalogue (demo-catalog.ts). Teardown is cleanup.ts alone.
import postgres from "postgres";
import cleanup, { revalidate } from "./cleanup";
import { loadDemoCatalog } from "./demo-catalog";

export default async function setup() {
  await cleanup();
  const sql = postgres(process.env.DATABASE_URL!, { prepare: false });
  try { await loadDemoCatalog(sql); } finally { await sql.end(); }
  await revalidate();
}
