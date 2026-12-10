import type { Metadata } from "next";
import { HomeSection } from "@/components/store/home-sections";
import { getHomepageSections } from "@/server/data";

export const metadata: Metadata = {
  title: { absolute: "EVO — Streetwear designed in Tunis" },
  description: "EVO — streetwear designed in Tunis, made in small runs. Delivery across Tunisia, cash on delivery.",
  alternates: { canonical: "/" },
};

export default async function Home() {
  const sections = await getHomepageSections();
  return sections.map((s) => <HomeSection key={s.id} section={s} />);
}
