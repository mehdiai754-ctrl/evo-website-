// Vitest globalSetup for integration runs: the test catalogue (e2e/demo-catalog.ts) exists only while they run.
import postgres from "postgres";
import { loadDemoCatalog, removeDemoCatalog } from "../../e2e/demo-catalog";

const withSql = async (fn: (sql: postgres.Sql) => Promise<unknown>) => {
  try { process.loadEnvFile(".env.local"); } catch {}
  const sql = postgres(process.env.DATABASE_URL!, { prepare: false });
  try { await fn(sql); } finally { await sql.end(); }
};
export const setup = () => withSql(loadDemoCatalog);
export const teardown = () => withSql(removeDemoCatalog);
