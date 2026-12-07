"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { track } from "@/lib/analytics";
import { placeOrderAction } from "@/app/(store)/checkout/actions";
import { cart } from "@/lib/cart";
import { formatTND } from "@/lib/money";
import { normalizeTnPhone } from "@/lib/phone";
import type { Governorate } from "@/server/data/types";
import { Button } from "@/components/ui/button";
import { Input, Select, Textarea } from "@/components/ui/field";
import { EmptyBag, LineList, Notices, PromoField, Summary, promoStore, syncCart, useQuote } from "./cart-view";

const radio = "flex min-h-14 cursor-pointer items-center gap-3 border border-line px-4 has-[:checked]:border-ink has-[:disabled]:cursor-not-allowed has-[:disabled]:opacity-50";

export function CheckoutForm({ governorates }: { governorates: Governorate[] }) {
  const router = useRouter();
  const formRef = useRef<HTMLFormElement>(null);
  const checkoutToken = useRef<string>(null); // idempotency key, made on first submit: a resubmit returns the same order
  const [governorateId, setGovernorateId] = useState("");
  const [phone, setPhone] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState("");
  const [pending, setPending] = useState(false);
  const { lines, quote, notices, setNotices } = useQuote({ governorateId: governorateId || undefined, phone: phone || undefined });
  const [promoCode] = promoStore.use();
  const begun = useRef(false);
  useEffect(() => {
    if (begun.current || !quote?.lines.length) return;
    begun.current = true;
    track({ name: "begin_checkout", items: quote.lines.map((l) => ({ id: l.productId, name: l.name, variant: `${l.colorName} / ${l.size}`, priceMillimes: l.unitPriceMillimes, quantity: l.quantity })) });
  }, [quote]);

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const text = (k: string) => String(f.get(k) ?? "");
    setPending(true);
    setFormError("");
    checkoutToken.current ??= crypto.randomUUID();
    const res = await placeOrderAction({
      checkoutToken: checkoutToken.current,
      customerName: text("customerName"), phone: text("phone"), email: text("email"), governorateId,
      city: text("city"), addressLine: text("addressLine"), deliveryNotes: text("deliveryNotes"),
      paymentMethod: "cod", promoCode: promoCode || undefined, termsAccepted: f.get("terms") === "on",
      lines: cart.read().map(({ variantId, quantity }) => ({ variantId, quantity })),
    });
    if (res.ok) {
      router.push(`/order-confirmation/${res.reference}?t=${res.token}`);
      cart.write([]);
      promoStore.write([]);
      return;
    }
    setPending(false);
    setFormError(res.error);
    setErrors("fieldErrors" in res ? res.fieldErrors : {});
    requestAnimationFrame(() => formRef.current?.querySelector<HTMLElement>("[aria-invalid=true], [role=alert]")?.focus());
    if ("quote" in res && res.quote) {
      setNotices(res.quote.notices);
      syncCart(res.quote);
    }
  }

  if (lines.length === 0 && !pending) return <div className="px-gutter lg:px-10"><Notices notices={notices} /><EmptyBag /></div>;

  return (
    <div className="grid gap-10 px-gutter lg:grid-cols-[1.4fr_1fr] lg:gap-16 lg:px-10">
      <form ref={formRef} onSubmit={submit} noValidate className="flex flex-col gap-10">
        <Notices notices={notices} />
        <fieldset className="flex flex-col gap-5">
          <legend className="display mb-5 text-3xl">Contact</legend>
          <Input name="customerName" label="Full name" autoComplete="name" required error={errors.customerName} />
          <Input
            name="phone" label="Phone" type="tel" inputMode="tel" autoComplete="tel" required placeholder="22 123 456"
            hint="Tunisian mobile, 8 digits. We call to confirm your order." error={errors.phone}
            onBlur={(e) => {
              const n = normalizeTnPhone(e.target.value);
              setPhone(n ?? "");
              setErrors((prev) => ({ ...prev, phone: n || !e.target.value ? "" : "Enter a valid Tunisian phone number (8 digits)." }));
            }}
          />
          <Input name="email" label="Email (optional)" type="email" autoComplete="email" error={errors.email} />
        </fieldset>

        <fieldset className="flex flex-col gap-5">
          <legend className="display mb-5 text-3xl">Delivery</legend>
          <Select name="governorateId" label="Governorate" required value={governorateId} onChange={(e) => setGovernorateId(e.target.value)} error={errors.governorateId}>
            <option value="">Choose a governorate</option>
            {governorates.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}
          </Select>
          <Input name="city" label="City" autoComplete="address-level2" required error={errors.city} />
          <Input name="addressLine" label="Address" autoComplete="street-address" required error={errors.addressLine} />
          <Textarea name="deliveryNotes" label="Delivery notes (optional)" maxLength={500} error={errors.deliveryNotes} />
        </fieldset>

        <fieldset className="flex flex-col gap-3">
          <legend className="display mb-5 text-3xl">Shipping method</legend>
          <label className={radio}>
            <input type="radio" name="shippingMethod" value="home" defaultChecked className="accent-ink" />
            <span className="flex-1 text-sm">Home delivery{quote?.etaText && <span className="text-muted"> · {quote.etaText}</span>}</span>
            <span className="text-sm tabular-nums">
              {quote?.shippingMillimes == null ? "—" : quote.shippingMillimes === 0 ? "Free" : formatTND(quote.shippingMillimes)}
            </span>
          </label>
        </fieldset>

        <fieldset className="flex flex-col gap-3">
          <legend className="display mb-5 text-3xl">Payment</legend>
          <label className={radio}>
            <input type="radio" name="paymentMethod" value="cod" defaultChecked className="accent-ink" />
            <span className="text-sm">Cash on delivery</span>
          </label>
          {errors.paymentMethod && <p className="text-sm text-accent">{errors.paymentMethod}</p>}
        </fieldset>

        <div className="flex flex-col gap-2">
          <label className="flex items-start gap-3 text-sm">
            <input type="checkbox" name="terms" required aria-invalid={!!errors.termsAccepted || undefined} aria-describedby={errors.termsAccepted ? "terms-error" : undefined} className="mt-1 size-4 accent-ink" />
            <span>I accept the <Link href="/policies/terms" className="underline underline-offset-4">terms of sale</Link> and the <Link href="/policies/returns" className="underline underline-offset-4">returns policy</Link>.</span>
          </label>
          {errors.termsAccepted && <p id="terms-error" className="text-sm text-accent">{errors.termsAccepted}</p>}
        </div>

        {formError && <p role="alert" tabIndex={-1} className="border border-accent px-4 py-3 text-sm text-accent">{formError}</p>}
        <Button type="submit" disabled={pending || !quote}>
          {pending ? "Placing order…" : `Place order${quote ? ` · ${formatTND(quote.totalMillimes)}` : ""}`}
        </Button>
      </form>

      <aside aria-label="Order summary" className="flex flex-col gap-6 lg:sticky lg:top-24 lg:self-start">
        <h2 className="display text-3xl">Summary</h2>
        <LineList lines={lines} />
        <PromoField quote={quote} />
        <Summary quote={quote} />
      </aside>
    </div>
  );
}
