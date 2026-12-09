// Client cart (PLAN.md §4: localStorage, no server cart). The server re-prices every line at checkout (F6/B4).
import { localStore } from "./local-store";
import type { Millimes } from "./money";

export interface CartLine {
  variantId: string;
  slug: string;
  name: string;
  colorName: string;
  size: string;
  image: string;
  unitPriceMillimes: Millimes;
  quantity: number;
  /** Stock seen when added; caps quantity client-side only. */
  maxQuantity: number;
}

/** Adds or merges a line, capping the total at stock. Returns null when nothing can be added (sold out or already at stock). */
export function addLine(lines: CartLine[], line: CartLine): CartLine[] | null {
  const existing = lines.find((l) => l.variantId === line.variantId)?.quantity ?? 0;
  const quantity = Math.min(existing + line.quantity, line.maxQuantity);
  if (line.maxQuantity <= 0 || line.quantity <= 0 || quantity <= existing) return null;
  return existing
    ? lines.map((l) => (l.variantId === line.variantId ? { ...l, ...line, quantity } : l))
    : [...lines, { ...line, quantity }];
}

export const cart = localStore<CartLine>("evo.cart");

/** Window event that opens the bag drawer; a CustomEvent<string> detail is announced inside it. */
export const CART_OPEN = "cart:open";
