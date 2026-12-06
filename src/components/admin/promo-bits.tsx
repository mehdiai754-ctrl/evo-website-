import { connection } from "next/server";
import { Badge } from "@/components/ui/misc";
import { formatTND } from "@/lib/money";
import type { PromoCode } from "@/server/data/types";

export const promoValue = (c: PromoCode) =>
  c.type === "percent" ? `${c.value / 100}% off${c.maxDiscountMillimes !== null ? ` (max ${formatTND(c.maxDiscountMillimes)})` : ""}`
  : c.type === "fixed" ? `${formatTND(c.value)} off` : "Free shipping";

/** What a customer would see right now: inactive beats scheduled beats expired beats used up. */
export function promoState(c: PromoCode, now: number) {
  if (!c.active) return "Inactive";
  if (now < Date.parse(c.startsAt)) return "Scheduled";
  if (c.endsAt && now >= Date.parse(c.endsAt)) return "Expired";
  if (c.usageLimit !== null && c.usesCount >= c.usageLimit) return "Used up";
  return "Live";
}

export const PromoStateBadge = ({ code, now }: { code: PromoCode; now: number }) => {
  const s = promoState(code, now);
  return <Badge tone={s === "Live" ? "ink" : s === "Scheduled" ? "outline" : "muted"}>{s}</Badge>;
};

/** Request time for server components (kept out of render so prerendering never captures it). */
export async function requestTime() {
  await connection();
  return Date.now();
}
