// The stock ledger (PLAN.md §7): every stock change goes through moveStock, which updates the variant and appends one movement, in one transaction.
import "server-only";
import { and, eq, sql } from "drizzle-orm";
import * as t from "@/server/db/schema";
import type { MovementReason } from "../types";
import type { Tx } from "./read";

export type Moved = { ok: true; stockAfter: number } | { ok: false; error: string };

/** Must run inside a transaction (the update and the movement commit together). The conditional update cannot take stock below 0, even under concurrent calls. */
export async function moveStock(tx: Tx, m: { variantId: string; delta: number; reason: MovementReason; note?: string; orderId?: string | null; actorId?: string | null }): Promise<Moved> {
  const v = t.productVariants;
  const [row] = await tx.update(v).set({ stockOnHand: sql`${v.stockOnHand} + ${m.delta}` })
    .where(and(eq(v.id, m.variantId), sql`${v.stockOnHand} + ${m.delta} >= 0`)).returning({ stockAfter: v.stockOnHand });
  if (!row) {
    const [cur] = await tx.select({ stock: v.stockOnHand }).from(v).where(eq(v.id, m.variantId));
    return { ok: false, error: cur ? `Only ${cur.stock} in stock: cannot remove ${-m.delta}.` : "Variant not found." };
  }
  if (m.delta !== 0) {
    await tx.insert(t.inventoryMovements).values({
      variantId: m.variantId, delta: m.delta, stockAfter: row.stockAfter, reason: m.reason, note: m.note ?? "", orderId: m.orderId ?? null, actorId: m.actorId ?? null,
    });
  }
  return { ok: true, stockAfter: row.stockAfter };
}
