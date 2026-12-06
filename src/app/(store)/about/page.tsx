import type { Metadata } from "next";
import Image from "next/image";
import { PageTitle } from "@/components/store/page-title";
import { ButtonLink } from "@/components/ui/button";

export const metadata: Metadata = {
  title: "About",
  description: "EVO is streetwear designed in Tunis and made in Tunisian ateliers, in small runs.",
  alternates: { canonical: "/about" },
};

// Placeholder copy until the client supplies their own (PLAN.md F7).
export default function AboutPage() {
  return (
    <>
      <PageTitle eyebrow="About" title="Underground roots, editorial eye." />
      <div className="page-grid gap-y-10 pb-section lg:pb-section-lg">
        <div className="relative col-span-4 aspect-[4/5] overflow-hidden bg-stone lg:col-span-6">
          <Image src="/stock/about-1.jpg" alt="" fill priority sizes="(min-width: 64rem) 50vw, 100vw" className="object-cover" />
        </div>
        <div className="col-span-4 flex flex-col gap-6 leading-relaxed text-ink/80 lg:col-span-5 lg:col-start-8">
          <p className="font-serif text-3xl leading-tight text-ink italic">Built in Tunis. Worn everywhere.</p>
          <p>EVO started as a handful of screen-printed tees passed between friends in the city. It is now a full streetwear label, still designed in Tunis and still made in small runs by Tunisian ateliers we know by name.</p>
          <p>We cut heavyweight cotton, wash it, and wear it before it reaches you. No restocks for the sake of it: when a piece is gone, it is gone.</p>
          <p>Every order ships to all 24 governorates, with cash on delivery available everywhere.</p>
          <ButtonLink href="/shop" className="self-start">Shop the collection</ButtonLink>
        </div>
      </div>
    </>
  );
}
