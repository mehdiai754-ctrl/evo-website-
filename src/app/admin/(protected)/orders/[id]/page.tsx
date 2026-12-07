import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { AdminHeader, dateTime, Notice, PaymentBadge, StatusBadge } from "@/components/admin/ui";
import { OrderItems } from "@/components/store/order-items";
import { Button } from "@/components/ui/button";
import { Input, Textarea } from "@/components/ui/field";
import { formatTND } from "@/lib/money";
import { formatTnPhone } from "@/lib/phone";
import { requireAdmin } from "@/server/auth/require-admin";
import { getOrderById, listGovernorates, listOrderEvents, listPayments } from "@/server/data";
import { canCollect, refundableMillimes, STATUS_LABEL, TRANSITIONS } from "@/server/services/orders";
import { orderAction } from "../actions";

export const metadata: Metadata = { title: "Order" };

export default function OrderPage(props: PageProps<"/admin/orders/[id]">) {
  return (
    <Suspense fallback={<p className="text-sm text-muted">Loading…</p>}>
      <OrderDetail {...props} />
    </Suspense>
  );
}

// Verb for each target status, so buttons read as actions.
const ACTION_LABEL: Record<string, string> = {
  confirmed: "Confirm order", processing: "Start processing", shipped: "Mark shipped", delivered: "Mark delivered", cancelled: "Cancel order", returned: "Mark returned",
};

async function OrderDetail({ params, searchParams }: PageProps<"/admin/orders/[id]">) {
  const { id } = await params;
  const { error, done } = await searchParams;
  const order = await getOrderById(id);
  if (!order) notFound();
  const [events, payments, governorates, admin] = await Promise.all([listOrderEvents(order), listPayments(order.id), listGovernorates(), requireAdmin()]);
  const refundable = refundableMillimes(payments);
  const next = TRANSITIONS[order.fulfilmentStatus];
  const box = "flex flex-col gap-4 border border-line p-5";
  const hidden = <input type="hidden" name="id" value={order.id} />;

  return (
    <>
      <Link href="/admin/orders" className="eyebrow text-muted hover:text-ink">← Orders</Link>
      <AdminHeader eyebrow={`Placed ${dateTime(order.placedAt)}`} title={order.reference}>
        <StatusBadge status={order.fulfilmentStatus} />
        <PaymentBadge status={order.paymentStatus} />
      </AdminHeader>
      {typeof error === "string" && <Notice tone="error">{error}</Notice>}
      {typeof done === "string" && <Notice>{done}</Notice>}

      <div className="grid gap-8 xl:grid-cols-[1.4fr_1fr]">
        <div className="flex flex-col gap-8">
          <section aria-labelledby="items" className={box}>
            <h2 id="items" className="eyebrow">Items</h2>
            <OrderItems order={{ items: order.items, totalMillimes: order.totalMillimes }} />
          </section>

          <section aria-labelledby="history" className={box}>
            <h2 id="history" className="eyebrow">History</h2>
            <ol className="flex flex-col gap-4 border-l border-line pl-5">
              {events.map((e) => (
                <li key={e.id} className="relative text-sm">
                  <span aria-hidden className={`absolute top-1.5 -left-[1.4rem] size-2 ${e.kind === "note" ? "border border-ink bg-paper" : "bg-ink"}`} />
                  <p className={e.kind === "note" ? "italic" : ""}>{e.message}</p>
                  <p className="text-xs text-muted">{dateTime(e.at)}</p>
                </li>
              ))}
            </ol>
            <form action={orderAction} className="flex flex-col gap-3 border-t border-line pt-4">
              {hidden}
              <input type="hidden" name="type" value="note" />
              <Textarea label="Internal note" name="text" required maxLength={1000} placeholder="e.g. Customer asked for delivery after 5pm" className="min-h-20" />
              <Button type="submit" variant="outline" className="self-start">Add note</Button>
            </form>
          </section>
        </div>

        <div className="flex flex-col gap-8">
          <section aria-labelledby="actions" className={box}>
            <h2 id="actions" className="eyebrow">Actions</h2>
            {next.length === 0 && !canCollect(order) && <p className="text-sm text-muted">This order is closed ({STATUS_LABEL[order.fulfilmentStatus].toLowerCase()}).</p>}
            {order.fulfilmentStatus === "pending_confirmation" && order.paymentMethod === "cod" && (
              <p className="text-sm text-ink/80">Call the customer to confirm this cash-on-delivery order before preparing it.</p>
            )}
            <div className="flex flex-wrap gap-3">
              {next.map((to) => (
                <form key={to} action={orderAction}>
                  {hidden}
                  <input type="hidden" name="type" value="status" />
                  <input type="hidden" name="to" value={to} />
                  <Button type="submit" variant={to === "cancelled" || to === "returned" ? "outline" : "primary"}>{ACTION_LABEL[to]}</Button>
                </form>
              ))}
              {canCollect(order) && (
                <form action={orderAction}>
                  {hidden}
                  <input type="hidden" name="type" value="collect" />
                  <Button type="submit">Mark COD collected · {formatTND(order.totalMillimes)}</Button>
                </form>
              )}
            </div>
            {next.includes("cancelled") && <p className="text-xs text-muted">Cancelling puts the items back in stock and frees the promo code use.</p>}
          </section>

          <section aria-labelledby="payment" className={box}>
            <h2 id="payment" className="eyebrow">Payment</h2>
            <dl className="grid grid-cols-2 gap-y-2 text-sm">
              <dt className="text-muted">Method</dt><dd>Cash on delivery</dd>
              <dt className="text-muted">Subtotal</dt><dd className="tabular-nums">{formatTND(order.subtotalMillimes)}</dd>
              <dt className="text-muted">Discount{order.couponCode ? ` (${order.couponCode})` : ""}</dt><dd className="tabular-nums">−{formatTND(order.discountMillimes)}</dd>
              <dt className="text-muted">Shipping</dt><dd className="tabular-nums">{formatTND(order.shippingMillimes)}</dd>
              <dt className="font-semibold">Total</dt><dd className="font-semibold tabular-nums">{formatTND(order.totalMillimes)}</dd>
            </dl>
            {payments.length > 0 && (
              <ul className="flex flex-col gap-1 border-t border-line pt-3 text-sm">
                {payments.map((p) => (
                  <li key={p.id} className="flex justify-between gap-4">
                    <span>{p.kind === "refund" ? "Refund" : "Charge"} · {p.note} <span className="text-xs text-muted">{dateTime(p.at)}</span></span>
                    <span className="tabular-nums">{p.kind === "refund" ? "−" : ""}{formatTND(p.amountMillimes)}</span>
                  </li>
                ))}
              </ul>
            )}
            {refundable > 0 && admin.role === "owner" && (
              <form action={orderAction} className="flex flex-col gap-3 border-t border-line pt-4">
                {hidden}
                <input type="hidden" name="type" value="refund" />
                <Input label="Refund amount (TND)" name="amount" type="number" inputMode="decimal" step="0.001" min="0.001" max={refundable / 1000} required hint={`Up to ${formatTND(refundable)}`} />
                <Input label="Reason" name="note" maxLength={300} placeholder="e.g. Returned item, damaged" />
                <Button type="submit" variant="outline" className="self-start">Record refund</Button>
              </form>
            )}
          </section>

          <section aria-labelledby="customer" className={box}>
            <h2 id="customer" className="eyebrow">Customer</h2>
            <address className="flex flex-col gap-1 text-sm not-italic">
              <span className="font-semibold">{order.customerName}</span>
              <a href={`tel:${order.phone}`} className="underline underline-offset-4">{formatTnPhone(order.phone)}</a>
              {order.email && <a href={`mailto:${order.email}`} className="underline underline-offset-4">{order.email}</a>}
              <span className="mt-2">{order.addressLine}</span>
              <span>{order.city}, {governorates.find((g) => g.id === order.governorateId)?.name ?? order.governorateId}</span>
            </address>
            {order.deliveryNotes && <p className="border-t border-line pt-3 text-sm"><span className="text-muted">Delivery notes: </span>{order.deliveryNotes}</p>}
          </section>
        </div>
      </div>
    </>
  );
}
