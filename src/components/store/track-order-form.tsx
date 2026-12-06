"use client";

import { useState, type FormEvent } from "react";
import { trackOrderAction } from "@/app/(store)/checkout/actions";
import type { FulfilmentStatus, TrackedOrder } from "@/server/data/types";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/field";
import { OrderItems } from "./order-items";

const STEPS: FulfilmentStatus[] = ["pending_confirmation", "confirmed", "processing", "shipped", "delivered"];
const LABEL: Record<FulfilmentStatus, string> = {
  pending_confirmation: "Awaiting confirmation", confirmed: "Confirmed", processing: "Preparing", shipped: "Shipped",
  delivered: "Delivered", cancelled: "Cancelled", returned: "Returned",
};
const PAYMENT: Record<TrackedOrder["paymentStatus"], string> = {
  unpaid: "Unpaid", pending: "Payment pending", paid: "Paid", failed: "Payment failed", refunded: "Refunded", partially_refunded: "Partially refunded",
};

export function TrackOrderForm() {
  const [result, setResult] = useState<{ order: TrackedOrder } | { error: string } | null>(null);
  const [pending, setPending] = useState(false);

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setPending(true);
    setResult(await trackOrderAction({ reference: f.get("reference"), phone: f.get("phone") }));
    setPending(false);
  }

  const order = result && "order" in result ? result.order : null;
  const step = order ? STEPS.indexOf(order.fulfilmentStatus) : -1;

  return (
    <div className="grid gap-10 px-gutter lg:grid-cols-[1fr_1.4fr] lg:gap-16 lg:px-10">
      <form onSubmit={submit} className="flex flex-col gap-5">
        <Input name="reference" label="Order reference" placeholder="EVO-XXXXXXXX" autoCapitalize="characters" required />
        <Input name="phone" label="Phone" type="tel" inputMode="tel" autoComplete="tel" placeholder="22 123 456" required />
        {result && "error" in result && <p role="alert" className="text-sm text-accent">{result.error}</p>}
        <Button type="submit" disabled={pending}>{pending ? "Looking up…" : "Track"}</Button>
      </form>

      {order && (
        <section aria-labelledby="status-title" aria-live="polite" className="flex flex-col gap-6">
          <div>
            <p className="eyebrow text-muted">{order.reference} · {new Date(order.placedAt).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" })} · {order.city}</p>
            <h2 id="status-title" className="display mt-2 text-4xl">{LABEL[order.fulfilmentStatus]}</h2>
            <p className="mt-1 text-sm text-muted">{order.paymentMethod === "cod" ? "Cash on delivery" : "Card"} · {PAYMENT[order.paymentStatus]}</p>
          </div>
          {step >= 0 && (
            <ol className="grid grid-cols-5 gap-1" aria-label="Progress">
              {STEPS.map((s, i) => (
                <li key={s} aria-current={i === step ? "step" : undefined} className={`border-t-2 pt-2 text-[0.625rem] eyebrow ${i <= step ? "border-ink" : "border-line text-muted"}`}>
                  {LABEL[s]}
                </li>
              ))}
            </ol>
          )}
          <OrderItems order={order} />
        </section>
      )}
    </div>
  );
}
