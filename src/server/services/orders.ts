// Order workflow (PLAN.md §12): the only allowed fulfilment transitions. Pure, shared by the mock and the Phase 2 data layer.
import { sum, type Millimes } from "@/lib/money";
import type { FulfilmentStatus, Order, Payment } from "@/server/data/types";

export const TRANSITIONS: Record<FulfilmentStatus, FulfilmentStatus[]> = {
  pending_confirmation: ["confirmed", "cancelled"],
  confirmed: ["processing", "cancelled"],
  processing: ["shipped", "cancelled"],
  shipped: ["delivered", "returned"],
  delivered: ["returned"],
  cancelled: [],
  returned: [],
};

export const canTransition = (from: FulfilmentStatus, to: FulfilmentStatus) => TRANSITIONS[from].includes(to);

export const STATUS_LABEL: Record<FulfilmentStatus, string> = {
  pending_confirmation: "Pending confirmation",
  confirmed: "Confirmed",
  processing: "Processing",
  shipped: "Shipped",
  delivered: "Delivered",
  cancelled: "Cancelled",
  returned: "Returned",
};

/** Charged minus refunded so far: the most a new refund may be. */
export function refundableMillimes(payments: Payment[]): Millimes {
  const of = (k: Payment["kind"]) => sum(payments.filter((p) => p.kind === k).map((p) => p.amountMillimes));
  return of("charge") - of("refund");
}

/** COD can be marked collected once the parcel is out with the courier, and only once. */
export const canCollect = (o: Order) => o.paymentMethod === "cod" && o.paymentStatus === "unpaid" && (o.fulfilmentStatus === "shipped" || o.fulfilmentStatus === "delivered");
