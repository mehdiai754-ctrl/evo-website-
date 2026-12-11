// One renderer per homepage_sections type (PLAN.md F3). Order and visibility come from the data layer.
import Image from "next/image";
import Link from "next/link";
import {
  getCollectionBySlug, getLookbookBySlug, getProductsByIds, listBestSellers, listProducts, type HomepageSection,
} from "@/server/data";
import { ButtonLink } from "@/components/ui/button";
import { Countdown } from "./countdown";
import { LookbookCarousel } from "./lookbook-carousel";
import { ProductCard } from "./product-card";
import { Reveal } from "./reveal";

type Of<T extends HomepageSection["type"]> = Extract<HomepageSection, { type: T }>["content"];

function SectionHead({ title, href, linkLabel = "View all" }: { title: string; href?: string; linkLabel?: string }) {
  return (
    <div className="mb-8 flex items-end justify-between gap-4 px-gutter lg:mb-10 lg:px-10">
      <h2 className="display text-5xl lg:text-7xl">{title}</h2>
      {href && (
        <Link href={href} className="eyebrow shrink-0 pb-1 underline-offset-4 hover:underline">
          {linkLabel} →
        </Link>
      )}
    </div>
  );
}

function Hero({ eyebrow, title, image, video, countdown, cta }: Of<"hero">) {
  return (
    <section className="relative isolate flex min-h-[85svh] items-end overflow-hidden bg-paper text-ink lg:min-h-[92svh]">
      {/* With a video the image shows only for reduced-motion users; the video's poster covers loading. */}
      <Image src={image} alt="" fill priority sizes="100vw" className={`-z-10 object-cover opacity-70 ${video ? "motion-safe:hidden" : ""}`} />
      {video && <video src={video} poster={image} autoPlay muted loop playsInline aria-hidden className="absolute inset-0 -z-10 size-full object-cover opacity-70 motion-reduce:hidden" />}
      <div aria-hidden className="absolute inset-0 -z-10 bg-gradient-to-t from-paper/80 via-paper/10 to-transparent" />
      <div className="page-grid w-full pb-12 lg:pb-16">
        <div className="reveal-load col-span-4 lg:col-span-12">
          <p className="eyebrow">{eyebrow}</p>
          <h1 className="display mt-4 text-[24vw] lg:text-[15rem]">{title}</h1>
          {countdown?.visible && <div className="mt-6"><Countdown endsAt={countdown.endsAt} /></div>}
          <ButtonLink href={cta.href} variant="outline" className="mt-8 border-ink text-ink hover:bg-ink hover:text-paper">
            {cta.label}
          </ButtonLink>
        </div>
      </div>
    </section>
  );
}

async function FeaturedCollections({ title, collectionSlugs }: Of<"featured_collections">) {
  const collections = (await Promise.all(collectionSlugs.map(getCollectionBySlug))).filter((c) => c !== null);
  return (
    <section className="py-section lg:py-section-lg">
      <SectionHead title={title} />
      <ul className="grid gap-gutter px-gutter sm:grid-cols-3 lg:gap-6 lg:px-10">
        {collections.map((c, i) => (
          <li key={c.id}>
            <Reveal delay={i * 0.08}>
              <Link href={`/collections/${c.slug}`} className="group relative block aspect-[3/4] overflow-hidden bg-stone">
                <Image src={c.image} alt="" fill sizes="(min-width: 40rem) 33vw, 100vw" className="object-cover transition-transform duration-700 ease-out group-hover:scale-[1.03]" />
                <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-paper/70 to-transparent p-5 pt-20 text-ink">
                  <h3 className="display text-4xl lg:text-5xl">{c.name}</h3>
                  <p className="mt-2 text-sm text-ink/80">{c.description}</p>
                </div>
              </Link>
            </Reveal>
          </li>
        ))}
      </ul>
    </section>
  );
}

async function ProductRail({ title, source, productIds, limit }: Of<"product_rail">) {
  const products =
    source === "new" ? (await listProducts({ sort: "new" })).slice(0, limit)
    : source === "best_sellers" ? await listBestSellers(limit)
    : (await getProductsByIds(productIds ?? [])).slice(0, limit);
  if (!products.length) return null;
  const href = source === "new" ? "/collections/new-in" : "/shop";
  return (
    <section className="py-section lg:py-section-lg">
      <SectionHead title={title} href={href} />
      {source === "manual" ? (
        <ul className="flex snap-x snap-mandatory gap-gutter overflow-x-auto scroll-px-gutter px-gutter pb-2 [scrollbar-width:none] lg:scroll-px-10 lg:gap-6 lg:px-10">
          {products.map((p) => (
            <li key={p.id} className="w-[70vw] shrink-0 snap-start sm:w-[42vw] lg:w-[calc((100%-4.5rem)/4)]">
              <ProductCard product={p} />
            </li>
          ))}
        </ul>
      ) : (
        <LookbookCarousel
          label={title}
          images={products.map((p) => p.images[0].src)}
          links={products.map((p) => ({ href: `/products/${p.slug}`, label: p.name }))}
        />
      )}
    </section>
  );
}

function Editorial({ title, body, image, href }: Of<"editorial">) {
  return (
    <section className="page-grid items-center gap-y-8 py-section lg:py-section-lg">
      <Reveal className="col-span-4 lg:col-span-7">
        <div className="relative aspect-[4/5] overflow-hidden bg-stone lg:aspect-[5/6]">
          <Image src={image} alt="" fill sizes="(min-width: 64rem) 58vw, 100vw" className="object-cover" />
        </div>
      </Reveal>
      <Reveal className="col-span-4 lg:col-span-4 lg:col-start-9" delay={0.1}>
        <p className="eyebrow text-muted">Campaign</p>
        <h2 className="mt-4 font-serif text-5xl leading-[1.05] italic lg:text-6xl">{title}</h2>
        <p className="mt-6 max-w-prose leading-relaxed text-ink/80">{body}</p>
        <ButtonLink href={href} variant="ghost" className="mt-6 -ml-6">
          Read the story →
        </ButtonLink>
      </Reveal>
    </section>
  );
}

function BrandStory({ title, body }: Of<"brand_story">) {
  return (
    <section className="grain bg-stone py-section text-ink lg:py-section-lg">
      <Reveal className="page-grid">
        <p className="eyebrow col-span-4 text-ink/50 lg:col-span-3">Our story</p>
        <div className="col-span-4 mt-6 lg:col-span-8 lg:mt-0">
          <h2 className="display text-6xl lg:text-8xl">{title}</h2>
          <p className="mt-8 max-w-2xl text-lg leading-relaxed text-ink/75">{body}</p>
          <ButtonLink href="/about" variant="outline" className="mt-10 border-ink text-ink hover:bg-ink hover:text-paper">
            About EVO
          </ButtonLink>
        </div>
      </Reveal>
    </section>
  );
}

async function LookbookPreview({ lookbookSlug }: Of<"lookbook_preview">) {
  const lb = await getLookbookBySlug(lookbookSlug);
  if (!lb) return null;
  return (
    <section className="py-section lg:py-section-lg">
      <SectionHead title={lb.title} href={`/lookbook/${lb.slug}`} linkLabel="Open lookbook" />
      <p className="-mt-4 mb-8 max-w-xl px-gutter font-serif text-2xl italic lg:-mt-6 lg:px-10">{lb.intro}</p>
      <ul className="grid grid-cols-2 gap-gutter px-gutter lg:grid-cols-4 lg:gap-6 lg:px-10">
        {lb.images.slice(0, 4).map((img, i) => (
          <li key={img.alt} className={i % 2 ? "lg:mt-16" : ""}>
            <Reveal delay={i * 0.06}>
              <figure>
                <div className="relative aspect-[3/4] overflow-hidden bg-stone">
                  <Image src={img.src} alt={img.alt} fill sizes="(min-width: 64rem) 25vw, 50vw" className="object-cover" />
                </div>
                <figcaption className="eyebrow mt-2 text-muted">{img.caption}</figcaption>
              </figure>
            </Reveal>
          </li>
        ))}
      </ul>
    </section>
  );
}

function Banner({ text, href }: Of<"banner">) {
  return (
    <Link href={href} className="display block border-y border-line py-6 text-center text-4xl hover:bg-stone lg:text-6xl">
      {text}
    </Link>
  );
}

export function HomeSection({ section: s }: { section: HomepageSection }) {
  switch (s.type) {
    case "hero": return <Hero {...s.content} />;
    case "featured_collections": return <FeaturedCollections {...s.content} />;
    case "product_rail": return <ProductRail {...s.content} />;
    case "editorial": return <Editorial {...s.content} />;
    case "brand_story": return <BrandStory {...s.content} />;
    case "lookbook_preview": return <LookbookPreview {...s.content} />;
    case "banner": return <Banner {...s.content} />;
  }
}
