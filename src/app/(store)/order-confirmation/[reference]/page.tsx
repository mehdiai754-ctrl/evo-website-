import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { OrderItems } from "@/components/store/order-items";
import { PageTitle } from "@/components/store/page-title";
import { ButtonLink } from "@/components/ui/button";
import { formatTND } from "@/lib/money";
import { formatTnPhone } from "@/lib/phone";
import { getOrderForConfirmation, listGovernorates } from "@/server/data";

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
  const { t } = await searchParams;
  const order = typeof t === "string" ? await getOrderForConfirmation(reference, t) : null;
  if (!order) notFound();
  const governorate = (await listGovernorates()).find((g) => g.id === order.governorateId)?.name;

  return (
    <>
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
