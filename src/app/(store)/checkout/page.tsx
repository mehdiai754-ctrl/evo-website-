import type { Metadata } from "next";
import { Suspense } from "react";
import { CheckoutForm } from "@/components/store/checkout-form";
import { PageTitle } from "@/components/store/page-title";
import { listGovernorates } from "@/server/data";

export const metadata: Metadata = { title: "Checkout", robots: { index: false } };

export default function CheckoutPage() {
  return (
    <>
      <PageTitle title="Checkout" intro="Guest checkout, delivery anywhere in Tunisia." />
      <Suspense fallback={null}>
        <Form />
      </Suspense>
    </>
  );
}

async function Form() {
  return <CheckoutForm governorates={await listGovernorates()} />;
}
