// Stock ledger (PLAN.md §7): every stock change goes through moveStock, which updates the variant and appends one movement.
import { randomUUID } from "node:crypto";
import * as db from "./seed";
import type { InventoryMovement, MovementReason, Product, Variant } from "../types";

const OPENING_AT = "2026-11-01T08:00:00.000Z";
export const movements: InventoryMovement[] = db.products.flatMap((p) => p.variants.filter((v) => v.stockOnHand > 0).map((v) => ({
  id: `open-${v.id}`, variantId: v.id, productId: p.id, sku: v.sku, delta: v.stockOnHand, stockAfter: v.stockOnHand,
  reason: "opening" as const, orderId: null, note: "Opening stock", at: OPENING_AT,
})));

export function findVariant(variantId: string): { product: Product; variant: Variant } | null {
  for (const product of db.products) {
    const variant = product.variants.find((v) => v.id === variantId);
    if (variant) return { product, variant };
  }
  return null;
}

/** Synchronous on purpose: checkout calls it between its stock check and the order write. */
export function moveStock(variantId: string, delta: number, reason: MovementReason, note = "", orderId: string | null = null): { ok: true; stockAfter: number } | { ok: false; error: string } {
  const hit = findVariant(variantId);
  if (!hit) return { ok: false, error: "Variant not found." };
  const after = hit.variant.stockOnHand + delta;
  if (after < 0) return { ok: false, error: `Only ${hit.variant.stockOnHand} in stock: cannot remove ${-delta}.` };
  if (delta === 0) return { ok: true, stockAfter: after };
  hit.variant.stockOnHand = after;
  movements.push({ id: randomUUID(), variantId, productId: hit.product.id, sku: hit.variant.sku, delta, stockAfter: after, reason, orderId, note, at: new Date().toISOString() });
  return { ok: true, stockAfter: after };
}
