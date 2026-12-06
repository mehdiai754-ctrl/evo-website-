import Image from "next/image";
import { formatTND } from "@/lib/money";
import type { Order } from "@/server/data/types";

/** Read-only items + totals for confirmation and tracking. Pass only what the page may show. */
export function OrderItems({ order }: { order: Pick<Order, "items" | "totalMillimes"> & Partial<Pick<Order, "subtotalMillimes" | "discountMillimes" | "shippingMillimes" | "couponCode">> }) {
  const row = "flex justify-between gap-4 py-1.5";
  return (
    <div className="text-sm tabular-nums">
      <ul className="border-t border-line">
        {order.items.map((it) => (
          <li key={it.variantId} className="flex gap-4 border-b border-line py-4">
            <div className="relative aspect-[4/5] w-16 shrink-0 bg-stone">
              <Image src={it.image} alt="" fill sizes="64px" className="object-cover" />
            </div>
            <div className="flex flex-1 justify-between gap-4">
              <div>
                <p className="font-medium">{it.productName}</p>
                <p className="text-muted">{it.colorName} · {it.size} · ×{it.quantity}</p>
              </div>
              <span>{formatTND(it.lineTotalMillimes)}</span>
            </div>
          </li>
        ))}
      </ul>
      <dl className="mt-4">
        {order.subtotalMillimes !== undefined && <div className={row}><dt>Subtotal</dt><dd>{formatTND(order.subtotalMillimes)}</dd></div>}
        {!!order.discountMillimes && <div className={`${row} text-accent`}><dt>Discount ({order.couponCode})</dt><dd>−{formatTND(order.discountMillimes)}</dd></div>}
        {order.shippingMillimes !== undefined && <div className={row}><dt>Shipping</dt><dd>{order.shippingMillimes ? formatTND(order.shippingMillimes) : "Free"}</dd></div>}
        <div className={`${row} mt-2 border-t border-ink pt-3 text-base font-medium`}><dt>Total</dt><dd>{formatTND(order.totalMillimes)}</dd></div>
      </dl>
    </div>
  );
}
