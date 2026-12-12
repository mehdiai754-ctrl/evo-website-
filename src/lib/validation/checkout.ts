import { z } from "zod";
import { normalizeTnPhone } from "@/lib/phone";

export const phoneSchema = z
  .string()
  .trim()
  .transform((v, ctx) => {
    const n = normalizeTnPhone(v);
    if (!n) {
      ctx.addIssue({ code: "custom", message: "Enter a valid Tunisian phone number (8 digits)." });
      return z.NEVER;
    }
    return n;
  });

// Postgres text rejects NUL, so a control character would only surface as a 500 after checkout's checks had already run (audit run-3).
// Tab and newlines stay allowed: delivery notes are a textarea.
const plain = (s: string) => !/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/.test(s);
const PLAIN = "Remove unsupported characters.";

export const cartLineSchema = z.object({
  variantId: z.string().min(1).max(64),
  quantity: z.number().int().min(1).max(99), // stock is the real cap (checked server-side)
});

export const checkoutSchema = z.object({
  checkoutToken: z.uuid(),
  customerName: z.string().trim().min(2, "Enter your full name.").max(120).refine(plain, PLAIN),
  phone: phoneSchema,
  email: z.union([z.email("Enter a valid email."), z.literal("")]).optional(),
  governorateId: z.string().min(1, "Choose a governorate."),
  city: z.string().trim().min(2, "Enter your city.").max(80).refine(plain, PLAIN),
  addressLine: z.string().trim().min(5, "Enter your street address.").max(200).refine(plain, PLAIN),
  deliveryNotes: z.string().trim().max(500).refine(plain, PLAIN).optional(),
  paymentMethod: z.literal("cod"),
  promoCode: z.string().trim().toUpperCase().max(32).optional(),
  lines: z.array(cartLineSchema).min(1, "Your bag is empty.").max(50),
});
export type CheckoutInput = z.infer<typeof checkoutSchema>;

export const trackOrderSchema = z.object({
  reference: z.string().trim().toUpperCase().regex(/^EVO-[A-Z0-9]{8}$/, "Check your order reference."),
  phone: phoneSchema,
});

export const promoCodeSchema = z.string().trim().toUpperCase().regex(/^[A-Z0-9_-]{3,32}$/, "Invalid code.");
