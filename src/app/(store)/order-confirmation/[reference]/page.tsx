import type { Metadata } from "next";
import { cookies } from "next/headers";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { TrackPurchase } from "@/components/store/consent-banner";
import { OrderItems } from "@/components/store/order-items";
import { ORDER_TOKEN_COOKIE, parseConsent } from "@/lib/analytics";
import { PageTitle } from "@/components/store/page-title";
import { ButtonLink } from "@/components/ui/button";
import { formatTND } from "@/lib/money";
import { formatTnPhone } from "@/lib/phone";
import { getOrderForConfirmation, getTrackingConfig, listGovernorates, type Order } from "@/server/data";

export const metadata: Metadata = { title: "Order confirmed", robots: { index: false } };

export default function OrderConfirmationPage(props: PageProps<"/order-confirmation/[reference]">) {
  return (
    <Suspense fallback={null}>
      <Confirmation {...props} />
    </Suspense>
  );
}

async function Confirmation({ params, searchParams }: PageProps<"/order-confirmation/[reference]">) {
  const { reference } = await params;
  // Analytics moves the token from the URL into a cookie for this page (lib/analytics.ts hideOrderToken).
  const t = (await searchParams).t ?? (await cookies()).get(ORDER_TOKEN_COOKIE)?.value;
  const order = typeof t === "string" ? await getOrderForConfirmation(reference, t) : null;
  if (!order) notFound();
  const governorate = (await listGovernorates()).find((g) => g.id === order.governorateId)?.name;
  const purchase = (await canTrackPurchase()) ? purchaseEvent(order) : null;

  return (
    <>
      {purchase && <TrackPurchase event={purchase} token={t as string} />}
      <PageTitle eyebrow="Thank you" title="Order placed" intro={`Your reference is ${order.reference}. Keep it to track your order.`} />
      <div className="grid gap-10 px-gutter lg:grid-cols-[1.4fr_1fr] lg:gap-16 lg:px-10">
        <section aria-labelledby="next-title" className="flex flex-col gap-6 text-sm">
          <h2 id="next-title" className="display text-3xl">What happens next</h2>
          <ol className="flex list-decimal flex-col gap-2 pl-5 text-ink/80">
            <li>We call you on {formatTnPhone(order.phone)} to confirm the order.</li>
            <li>Your parcel ships to {order.addressLine}, {order.city}, {governorate}.</li>
            <li>Pay {formatTND(order.totalMillimes)} in cash to the courier on delivery.</li>
          </ol>
          <div className="flex flex-wrap gap-3">
            <ButtonLink href="/track-order" variant="outline">Track order</ButtonLink>
            <ButtonLink href="/shop">Keep shopping</ButtonLink>
          </div>
        </section>
        <aside aria-label="Order summary">
          <OrderItems order={order} />
        </aside>
      </div>
    </>
  );
}

/** Only offer the one-time Purchase when this visitor consented to a provider that is switched on; otherwise the order stays unclaimed. */
async function canTrackPurchase() {
  const [consent, config] = [parseConsent((await cookies()).get("evo_consent")?.value), await getTrackingConfig()];
  return !!consent && ((consent.analytics && !!config.ga4) || (consent.marketing && !!config.metaPixel));
}

// COD: fired at placement, labelled "order placed (COD, not collected)" (ANALYTICS_POLICY.md). Product ids only, no customer data.
const purchaseEvent = (o: Order) => ({
  name: "purchase" as const, eventId: o.reference, valueMillimes: o.totalMillimes, shippingMillimes: o.shippingMillimes, coupon: o.couponCode,
  items: o.items.map((i) => ({ id: i.productId, name: i.productName, variant: `${i.colorName} / ${i.size}`, priceMillimes: i.unitPriceMillimes, quantity: i.quantity })),
});
