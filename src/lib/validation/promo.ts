import { z } from "zod";
import { tnd } from "@/lib/money";

// Admin promo form. Money is typed in TND and stored in millimes; percent is typed in % and stored in basis points.
const tndAmount = z.coerce.number().min(0, "Must be 0 or more.").max(100_000).transform(tnd);
const optional = <T extends z.ZodType>(s: T) => z.preprocess((v) => (v === "" || v == null ? null : v), s.nullable());
// datetime-local has no zone: read it as Tunis time (UTC+1 all year, no DST). A bare date means 00:00.
const date = z.string().regex(/^\d{4}-\d{2}-\d{2}(T\d{2}:\d{2})?$/, "Pick a date and time.")
  .transform((v) => new Date(`${v.length === 10 ? `${v}T00:00` : v}:00+01:00`).toISOString());

export const promoFormSchema = z
  .object({
    code: z.string().trim().toUpperCase().regex(/^[A-Z0-9_-]{3,32}$/, "3–32 letters, digits, - or _."),
    description: z.string().trim().min(2, "Add a short description.").max(200),
    type: z.enum(["percent", "fixed", "free_shipping"]),
    value: z.coerce.number().min(0, "Must be 0 or more."),
    startsAt: date,
    endsAt: optional(date),
    minSubtotal: tndAmount,
    maxDiscount: optional(tndAmount),
    usageLimit: optional(z.coerce.number().int("Whole number.").min(1, "At least 1.")),
    perCustomerLimit: optional(z.coerce.number().int("Whole number.").min(1, "At least 1.")),
    eligibility: z.enum(["all", "first_order"]),
    active: z.preprocess((v) => v === "on" || v === true, z.boolean()),
  })
  .superRefine((d, ctx) => {
    if (d.type === "percent" && (d.value <= 0 || d.value > 100)) ctx.addIssue({ code: "custom", path: ["value"], message: "Between 0 and 100 %." });
    if (d.type === "fixed" && d.value <= 0) ctx.addIssue({ code: "custom", path: ["value"], message: "Enter an amount in TND." });
    if (d.endsAt && d.endsAt <= d.startsAt) ctx.addIssue({ code: "custom", path: ["endsAt"], message: "Must be after the start." });
  })
  .transform(({ value, minSubtotal, maxDiscount, ...d }) => ({
    ...d,
    value: d.type === "percent" ? Math.round(value * 100) : d.type === "fixed" ? tnd(value) : 0,
    minSubtotalMillimes: minSubtotal,
    maxDiscountMillimes: d.type === "percent" ? maxDiscount : null,
  }));

export type PromoInput = z.output<typeof promoFormSchema>;

export const refundSchema = z.object({
  amount: z.coerce.number().positive("Enter an amount.").max(100_000).transform(tnd),
  note: z.string().trim().max(300).default(""),
});

/** ISO instant → "YYYY-MM-DDTHH:mm" in Tunis time (UTC+1, no DST), for datetime-local inputs. */
export const tunisLocal = (iso: string) => new Date(Date.parse(iso) + 3_600_000).toISOString().slice(0, 16);
