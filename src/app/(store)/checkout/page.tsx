import type { Metadata } from "next";
import { CheckoutForm } from "@/components/store/checkout-form";
import { PageTitle } from "@/components/store/page-title";
import { listGovernorates } from "@/server/data";

export const metadata: Metadata = { title: "Checkout", robots: { index: false } };

export default async function CheckoutPage() {
  return (
    <>
      <PageTitle title="Checkout" intro="Guest checkout. Pay cash on delivery anywhere in Tunisia." />
      <CheckoutForm governorates={await listGovernorates()} />
    </>
  );
}
