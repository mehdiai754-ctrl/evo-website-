"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";
import { quoteAction } from "@/app/(store)/checkout/actions";
import { cart, CART_OPEN, type CartLine } from "@/lib/cart";
import { localStore } from "@/lib/local-store";
import { formatTND, sum } from "@/lib/money";
import type { Governorate, Quote } from "@/server/data/types";
import { Button, ButtonLink } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/field";
import { Sheet } from "@/components/ui/sheet";

/** The applied promo code, kept between the bag and checkout. */
export const promoStore = localStore<string>("evo.promo");

const subtotalOf = (lines: CartLine[]) => sum(lines.map((l) => l.unitPriceMillimes * l.quantity));
const countOf = (lines: CartLine[]) => lines.reduce((n, l) => n + l.quantity, 0);

/** Server re-price of the bag. Syncs the local bag to it (prices, stock caps, removed lines) and keeps the last notices. */
export function useQuote(extra: { governorateId?: string } = {}) {
  const lines = cart.use();
  const [promoCode] = promoStore.use();
  const [quote, setQuote] = useState<Quote | null>(null);
  const [notices, setNotices] = useState<string[]>([]);
  const key = JSON.stringify({ lines: lines.map(({ variantId, quantity }) => ({ variantId, quantity })), promoCode, ...extra });

  useEffect(() => {
    let stale = false;
    quoteAction(JSON.parse(key)).then((q) => {
      if (stale || !q) return;
      setQuote(q);
      if (q.notices.length) setNotices(q.notices);
      syncCart(q);
    });
    return () => { stale = true; };
  }, [key]);

  return { lines, quote, notices, setNotices };
}

/** Makes the local bag match a server quote (current prices, stock caps, unavailable lines removed). */
export function syncCart(q: Quote) {
  const current = cart.read();
  const next = current.flatMap((l) => {
    const s = q.lines.find((x) => x.variantId === l.variantId);
    return s ? [{ ...l, unitPriceMillimes: s.unitPriceMillimes, quantity: s.quantity, maxQuantity: s.maxQuantity }] : [];
  });
  if (JSON.stringify(next) !== JSON.stringify(current)) cart.write(next);
}

function LineItem({ line }: { line: CartLine }) {
  const update = (quantity: number) => cart.write(cart.read().map((l) => (l.variantId === line.variantId ? { ...l, quantity } : l)));
  const remove = () => cart.write(cart.read().filter((l) => l.variantId !== line.variantId));
  const options = Math.max(Math.min(line.maxQuantity, 10), line.quantity);

  return (
    <li className="flex gap-4 border-b border-line py-4">
      <Link href={`/products/${line.slug}`} className="relative aspect-[4/5] w-20 shrink-0 bg-stone" tabIndex={-1} aria-hidden>
        <Image src={line.image} alt="" fill sizes="80px" className="object-cover" />
      </Link>
      <div className="flex flex-1 flex-col gap-1 text-sm">
        <div className="flex justify-between gap-4">
          <Link href={`/products/${line.slug}`} className="font-medium hover:underline underline-offset-4">{line.name}</Link>
          <span className="tabular-nums">{formatTND(line.unitPriceMillimes * line.quantity)}</span>
        </div>
        <p className="text-muted">{line.colorName} · {line.size}</p>
        <div className="mt-auto flex items-center justify-between gap-4 pt-2">
          <select
            aria-label={`Quantity, ${line.name} ${line.colorName} ${line.size}`}
            value={line.quantity}
            onChange={(e) => update(Number(e.target.value))}
            className="min-h-10 border border-line bg-paper px-3 tabular-nums focus:border-ink focus:outline-none"
          >
            {Array.from({ length: options }, (_, i) => <option key={i + 1} value={i + 1}>{i + 1}</option>)}
          </select>
          <button type="button" onClick={remove} className="eyebrow p-2 text-muted underline underline-offset-4 hover:text-ink" aria-label={`Remove ${line.name} ${line.colorName} ${line.size}`}>
            Remove
          </button>
        </div>
      </div>
    </li>
  );
}

export function LineList({ lines }: { lines: CartLine[] }) {
  return <ul className="border-t border-line">{lines.map((l) => <LineItem key={l.variantId} line={l} />)}</ul>;
}

export function Notices({ notices }: { notices: string[] }) {
  if (!notices.length) return null;
  return (
    <ul role="status" className="mb-6 flex flex-col gap-1 border border-accent px-4 py-3 text-sm text-accent">
      {notices.map((n) => <li key={n}>{n}</li>)}
    </ul>
  );
}

export function EmptyBag() {
  return (
    <div className="flex flex-col items-start gap-6 py-10">
      <p className="text-sm text-ink/80">Your bag is empty.</p>
      <ButtonLink href="/shop">Shop all</ButtonLink>
    </div>
  );
}

export function Summary({ quote }: { quote: Quote | null }) {
  const row = "flex justify-between gap-4 py-1.5";
  if (!quote) return <p className="text-sm text-muted" aria-busy>Calculating…</p>;
  return (
    <dl className="text-sm tabular-nums" aria-live="polite">
      <div className={row}><dt>Subtotal</dt><dd>{formatTND(quote.subtotalMillimes)}</dd></div>
      {quote.discountMillimes > 0 && (
        <div className={`${row} text-accent`}><dt>Discount ({quote.promo?.code})</dt><dd>−{formatTND(quote.discountMillimes)}</dd></div>
      )}
      <div className={row}>
        <dt>Shipping</dt>
        <dd>{quote.shippingMillimes === null ? <span className="text-muted">Choose a governorate</span> : quote.shippingMillimes === 0 ? "Free" : formatTND(quote.shippingMillimes)}</dd>
      </div>
      <div className={`${row} mt-2 border-t border-ink pt-3 text-base font-medium`}><dt>Total</dt><dd>{formatTND(quote.totalMillimes)}</dd></div>
      <p className="mt-1 text-xs text-muted">VAT included.</p>
    </dl>
  );
}

export function PromoField({ quote }: { quote: Quote | null }) {
  const [applied] = promoStore.use();
  const [error, setError] = useState("");

  function apply(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const code = String(new FormData(e.currentTarget).get("code") ?? "").trim().toUpperCase();
    if (!/^[A-Z0-9_-]{3,32}$/.test(code)) return setError("Enter a valid code.");
    setError("");
    promoStore.write([code]);
  }

  if (applied) {
    const result = quote?.promo;
    return (
      <div className="flex items-start justify-between gap-4 text-sm">
        <p role="status">
          <span className="eyebrow">{applied}</span>{" "}
          {result && <span className={result.ok ? "text-ink/80" : "text-accent"}>— {result.ok ? "applied" : result.message}</span>}
        </p>
        <button type="button" onClick={() => promoStore.write([])} className="eyebrow underline underline-offset-4">Remove</button>
      </div>
    );
  }
  return (
    <form onSubmit={apply} className="flex items-end gap-2">
      <div className="flex-1"><Input name="code" label="Promo code" autoComplete="off" error={error} /></div>
      <Button type="submit" variant="outline">Apply</Button>
    </form>
  );
}

export function CartPageView({ governorates }: { governorates: Governorate[] }) {
  const [governorateId, setGovernorateId] = useState("");
  const { lines, quote, notices } = useQuote({ governorateId: governorateId || undefined });

  return (
    <div className="px-gutter lg:px-10">
      <Notices notices={notices} />
      {lines.length === 0 ? <EmptyBag /> : (
        <div className="grid gap-10 lg:grid-cols-[1.5fr_1fr] lg:gap-16">
          <LineList lines={lines} />
          <aside aria-label="Order summary" className="flex flex-col gap-6 lg:sticky lg:top-24 lg:self-start">
            <Select label="Estimate shipping" value={governorateId} onChange={(e) => setGovernorateId(e.target.value)}>
              <option value="">Choose a governorate</option>
              {governorates.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}
            </Select>
            {quote?.etaText && <p className="-mt-4 text-sm text-muted">Delivery in {quote.etaText}.</p>}
            <PromoField quote={quote} />
            <Summary quote={quote} />
            <ButtonLink href="/checkout">Checkout</ButtonLink>
          </aside>
        </div>
      )}
    </div>
  );
}

/** Header bag button + drawer. Local prices only; the bag page and checkout re-price on the server. */
export function CartDrawer({ className }: { className: string }) {
  const lines = cart.use();
  const count = countOf(lines);
  return (
    <Sheet
      title="Your bag"
      openOn={CART_OPEN}
      triggerLabel={`Bag, ${count} item${count === 1 ? "" : "s"}`}
      triggerClassName={className}
      trigger={<>Bag <span className="tabular-nums">({count})</span></>}
    >
      {lines.length === 0 ? <EmptyBag /> : (
        <div className="flex flex-col gap-6">
          <LineList lines={lines} />
          <p className="flex justify-between text-sm tabular-nums"><span>Subtotal</span><span>{formatTND(subtotalOf(lines))}</span></p>
          <p className="-mt-4 text-xs text-muted">Shipping and promo codes are calculated at checkout.</p>
          <div className="flex flex-col gap-2">
            <ButtonLink href="/checkout">Checkout</ButtonLink>
            <ButtonLink href="/cart" variant="outline">View bag</ButtonLink>
          </div>
        </div>
      )}
    </Sheet>
  );
}
