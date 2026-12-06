import type { Metadata } from "next";
import { CartPageView } from "@/components/store/cart-view";
import { PageTitle } from "@/components/store/page-title";
import { listGovernorates } from "@/server/data";

export const metadata: Metadata = { title: "Your bag", robots: { index: false } };

export default async function CartPage() {
  return (
    <>
      <PageTitle title="Your bag" />
      <CartPageView governorates={await listGovernorates()} />
    </>
  );
}
