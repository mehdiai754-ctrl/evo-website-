import type { Metadata } from "next";
import { Catalog } from "@/components/store/catalog";
import { PageTitle } from "@/components/store/page-title";

export const metadata: Metadata = {
  title: "Shop all",
  description: "Every EVO piece: tees, hoodies, outerwear and accessories, in small runs.",
  alternates: { canonical: "/shop" },
};

export default function ShopPage({ searchParams }: PageProps<"/shop">) {
  return (
    <>
      <PageTitle title="Shop all" />
      <Catalog scope={{}} searchParams={searchParams} />
    </>
  );
}
