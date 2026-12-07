import "server-only";
import { db } from "@/server/db";
import { auditLogs } from "@/server/db/schema";

/** Insert-only admin audit trail (PLAN.md §8). Pass the transaction so the log commits with the change. */
export async function audit(entry: typeof auditLogs.$inferInsert, q: Pick<typeof db, "insert"> = db) {
  await q.insert(auditLogs).values(entry);
}
