"use client";
import { useActionState, useState } from "react";
import { savePromoAction, type PromoFormState } from "@/app/admin/(protected)/promo-codes/actions";
import { Notice } from "@/components/admin/ui";
import { Button } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/field";
import { tunisLocal } from "@/lib/validation/promo";
import type { PromoCode } from "@/server/data/types";

/** Create (no `code` prop; `now` defaults the start) or edit. Times are Tunis time. Values are shown in TND and %, stored in millimes and basis points. */
export function PromoForm({ code, now = "" }: { code?: PromoCode; now?: string }) {
  const [state, action, pending] = useActionState<PromoFormState, FormData>(savePromoAction, null);
  const [type, setType] = useState<PromoCode["type"]>(code?.type ?? "percent");
  const e = state?.fieldErrors ?? {};
  const tnd = (m: number | null | undefined) => (m == null ? "" : String(m / 1000));
  const local = (iso: string | null | undefined) => (iso ? tunisLocal(iso) : "");
  const sent = state?.values;
  const v = (name: string, fallback: string | number | null | undefined) => sent?.[name] ?? String(fallback ?? "");
  const value = code ? (code.type === "percent" ? String(code.value / 100) : code.type === "fixed" ? tnd(code.value) : "") : "";

  return (
    <form action={action} className="flex max-w-3xl flex-col gap-6" noValidate>
      {code && <input type="hidden" name="id" value={code.id} />}
      {state?.error && <Notice tone="error">{state.error}</Notice>}
      <div className="grid gap-5 sm:grid-cols-2">
        <Input label="Code" name="code" defaultValue={v("code", code?.code)} required maxLength={32} autoCapitalize="characters" error={e.code} hint="Letters, digits, - or _. Customers type it at checkout." />
        <Input label="Description" name="description" defaultValue={v("description", code?.description)} required maxLength={200} error={e.description} hint="Shown to the customer when the code applies." />
        <Select label="Type" name="type" value={type} onChange={(ev) => setType(ev.target.value as PromoCode["type"])} error={e.type}>
          <option value="percent">Percent off</option>
          <option value="fixed">Fixed amount off</option>
          <option value="free_shipping">Free shipping</option>
        </Select>
        {type === "free_shipping" ? (
          <input type="hidden" name="value" value="0" />
        ) : (
          <Input label={type === "percent" ? "Discount (%)" : "Discount (TND)"} name="value" type="number" inputMode="decimal" step={type === "percent" ? "0.01" : "0.001"} min="0" defaultValue={v("value", value)} required error={e.value} />
        )}
        <Input label="Starts (Tunis time)" name="startsAt" type="datetime-local" defaultValue={v("startsAt", local(code?.startsAt) || now)} required error={e.startsAt} />
        <Input label="Ends (Tunis time, optional)" name="endsAt" type="datetime-local" defaultValue={v("endsAt", local(code?.endsAt))} error={e.endsAt} hint="Leave empty for no end. The code stops working at this exact minute." />
        <Input label="Minimum bag (TND)" name="minSubtotal" type="number" inputMode="decimal" step="0.001" min="0" defaultValue={v("minSubtotal", tnd(code?.minSubtotalMillimes) || "0")} error={e.minSubtotal} />
        {type === "percent" && (
          <Input label="Maximum discount (TND, optional)" name="maxDiscount" type="number" inputMode="decimal" step="0.001" min="0" defaultValue={v("maxDiscount", tnd(code?.maxDiscountMillimes))} error={e.maxDiscount} />
        )}
        <Input label="Total uses (optional)" name="usageLimit" type="number" step="1" min="1" defaultValue={v("usageLimit", code?.usageLimit)} error={e.usageLimit} hint="Empty = unlimited." />
        <Input label="Uses per customer (optional)" name="perCustomerLimit" type="number" step="1" min="1" defaultValue={v("perCustomerLimit", code?.perCustomerLimit)} error={e.perCustomerLimit} hint="Counted by phone number." />
        <Select label="Who can use it" name="eligibility" defaultValue={v("eligibility", code?.eligibility ?? "all")} error={e.eligibility}>
          <option value="all">Everyone</option>
          <option value="first_order">First order only</option>
        </Select>
      </div>
      <label className="flex items-center gap-3 text-sm">
        <input type="checkbox" name="active" defaultChecked={sent ? sent.active === "on" : (code?.active ?? true)} className="size-5 accent-ink" />
        Active — customers can use this code
      </label>
      <Button type="submit" disabled={pending} className="self-start">{pending ? "Saving…" : code ? "Save changes" : "Create code"}</Button>
    </form>
  );
}
