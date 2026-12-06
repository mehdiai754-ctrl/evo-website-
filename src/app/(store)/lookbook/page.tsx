import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { PageTitle } from "@/components/store/page-title";
import { Reveal } from "@/components/store/reveal";
import { listLookbooks } from "@/server/data";

export const metadata: Metadata = {
  title: "Lookbook",
  description: "Campaigns and lookbooks from EVO, shot in Tunis.",
  alternates: { canonical: "/lookbook" },
};

const KIND = { lookbook: "Lookbook", campaign: "Campaign", editorial: "Editorial" } as const;

export default async function LookbookIndex() {
  const lookbooks = await listLookbooks();
  return (
    <>
      <PageTitle eyebrow="Stories" title="Lookbook" intro="Campaigns, lookbooks and editorials. Every piece shown links back to the shop." />
      <ul className="grid gap-x-6 gap-y-14 px-gutter pb-section sm:grid-cols-2 lg:px-10 lg:pb-section-lg">
        {lookbooks.map((lb, i) => (
          <li key={lb.id} className={i % 2 ? "sm:mt-24" : ""}>
            <Reveal delay={i * 0.06}>
              <Link href={`/lookbook/${lb.slug}`} className="group block">
                <div className="relative aspect-[4/5] overflow-hidden bg-stone">
                  <Image src={lb.cover} alt="" fill priority={i === 0} sizes="(min-width: 40rem) 50vw, 100vw" className="object-cover transition-transform duration-700 ease-out group-hover:scale-[1.03]" />
                </div>
                <p className="eyebrow mt-4 text-muted">{KIND[lb.kind]}</p>
                <h2 className="display mt-1 text-5xl lg:text-6xl">{lb.title}</h2>
                <p className="mt-2 font-serif text-xl italic">{lb.intro}</p>
              </Link>
            </Reveal>
          </li>
        ))}
      </ul>
    </>
  );
}
