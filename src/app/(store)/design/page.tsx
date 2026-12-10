import type { Metadata } from "next";
import { Reveal } from "@/components/store/reveal";
import { Button, ButtonLink } from "@/components/ui/button";
import { Input, Select, Textarea } from "@/components/ui/field";
import { Accordion, Badge, Price } from "@/components/ui/misc";
import { Sheet } from "@/components/ui/sheet";

// Type and colour specimen for client sign-off (F2). Not linked from the site.
export const metadata: Metadata = { title: "Design system", robots: { index: false, follow: false } };

const palette = [
  ["Ink", "#F5F5F3", "bg-ink", "text-paper"],
  ["Paper", "#000000", "bg-paper border border-line", ""],
  ["Stone", "#141414", "bg-stone", ""],
  ["Muted", "#8F8F8F", "bg-muted", "text-paper"],
  ["Line", "#2A2A2A", "bg-line", ""],
  ["Accent — sale & error only", "#F0443A", "bg-accent", "text-paper"],
] as const;

function Section({ n, title, children }: { n: string; title: string; children: React.ReactNode }) {
  return (
    <section className="page-grid mx-auto max-w-[90rem] border-t border-line py-section lg:py-24">
      <header className="col-span-4 mb-10 lg:col-span-3 lg:mb-0">
        <p className="eyebrow text-muted">{n}</p>
        <h2 className="display mt-2 text-4xl">{title}</h2>
      </header>
      <div className="col-span-4 lg:col-span-9">{children}</div>
    </section>
  );
}

export default function DesignPage() {
  return (
    <>
      <section className="page-grid mx-auto max-w-[90rem] pt-12 pb-section lg:pt-20 lg:pb-24">
        <div className="col-span-4 lg:col-span-12">
          <p className="eyebrow">EVO design system — v1 for approval</p>
          <h1 className="display mt-6 text-[19vw] lg:text-[13.5rem]">
            Editorial
            <br />
            minimal<span className="font-serif text-[0.8em] font-normal normal-case italic">, with an edge.</span>
          </h1>
        </div>
      </section>

      <Section n="01" title="Colour">
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {palette.map(([name, hex, bg, fg]) => (
            <li key={name} className={`flex aspect-[4/3] flex-col justify-end p-4 ${bg} ${fg}`}>
              <span className="text-sm font-semibold">{name}</span>
              <span className="text-xs tabular-nums opacity-70">{hex}</span>
            </li>
          ))}
        </ul>
      </Section>

      <Section n="02" title="Type">
        <div className="flex flex-col gap-12">
          <div>
            <p className="eyebrow text-muted">Display — Archivo, condensed 62%, ExtraBold, uppercase</p>
            <p className="display mt-3 text-7xl sm:text-9xl">New drop 04</p>
          </div>
          <div>
            <p className="eyebrow text-muted">Editorial — Instrument Serif, italic</p>
            <p className="mt-3 font-serif text-5xl leading-tight italic sm:text-6xl">Made for the streets of Tunis.</p>
          </div>
          <div className="grid gap-8 sm:grid-cols-2">
            <div>
              <p className="eyebrow text-muted">Body — Archivo Regular 16/26</p>
              <p className="mt-3 max-w-prose leading-relaxed">
                Heavyweight cotton, cut boxy and dropped at the shoulder. Garment-dyed so every piece fades its own way. Delivered across all 24 governorates.
              </p>
            </div>
            <div>
              <p className="eyebrow text-muted">Label — Archivo SemiBold 11, tracked 16%</p>
              <p className="eyebrow mt-3">Add to bag · Size guide · Free delivery</p>
            </div>
          </div>
          <ol className="flex flex-col gap-2 border-t border-line pt-8">
            {["text-8xl", "text-6xl", "text-5xl", "text-4xl", "text-2xl"].map((s) => (
              <li key={s} className="flex items-baseline gap-6">
                <span className="w-16 shrink-0 text-xs text-muted">{s.replace("text-", "")}</span>
                <span className={`display ${s}`}>Evo</span>
              </li>
            ))}
          </ol>
        </div>
      </Section>

      <Section n="03" title="Controls">
        <div className="flex flex-col gap-10">
          <div className="flex flex-wrap gap-3">
            <Button>Add to bag</Button>
            <Button variant="outline">Size guide</Button>
            <ButtonLink href="/shop" variant="ghost">
              Shop all →
            </ButtonLink>
            <Button disabled>Sold out</Button>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <Badge>New</Badge>
            <Badge tone="sale">−20%</Badge>
            <Badge tone="outline">Last pieces</Badge>
            <Badge tone="muted">Sold out</Badge>
            <span className="mx-3 h-6 w-px bg-line" />
            <Price millimes={129000} />
            <Price millimes={159000} saleMillimes={119000} />
          </div>
          <form className="grid gap-6 sm:grid-cols-2">
            <Input label="Full name" placeholder="Mehdi Ben Ali" autoComplete="name" />
            <Input label="Phone" type="tel" inputMode="tel" defaultValue="22 12" error="Enter a valid Tunisian number, e.g. 22 123 456." />
            <Select label="Governorate" defaultValue="">
              <option value="" disabled>
                Choose…
              </option>
              <option>Tunis</option>
              <option>Ariana</option>
              <option>Sfax</option>
            </Select>
            <Input label="Promo code" hint="Applied at checkout." />
            <div className="sm:col-span-2">
              <Textarea label="Delivery note" placeholder="Building, floor, landmark…" />
            </div>
          </form>
        </div>
      </Section>

      <Section n="04" title="Overlays">
        <div className="flex flex-wrap gap-3">
          <Sheet title="Your bag" trigger="Open drawer" triggerClassName={`eyebrow inline-flex min-h-12 items-center border border-ink px-6`}>
            <p className="text-sm text-ink/70">The cart drawer slides in from the right. Built in F6.</p>
          </Sheet>
          <Sheet title="Size guide" side="center" trigger="Open dialog" triggerClassName={`eyebrow inline-flex min-h-12 items-center border border-ink px-6`}>
            <p className="text-sm text-ink/70">Centred dialog, used for size guide and quick view.</p>
          </Sheet>
        </div>
        <div className="mt-10 max-w-xl">
          <Accordion
            items={[
              { title: "Details & fit", content: "Boxy fit, dropped shoulder. Model is 1.84 m and wears L." },
              { title: "Delivery", content: "2–4 working days. Cash on delivery available everywhere." },
              { title: "Returns", content: "Exchange within 14 days, unworn with tags." },
            ]}
          />
        </div>
      </Section>

      <Section n="05" title="Motion">
        <p className="mb-8 max-w-prose text-sm text-ink/70">200–600 ms, ease-out, opacity and transform only. Scroll down: each block reveals once. Turned off for reduced-motion users.</p>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {[0, 0.08, 0.16, 0.24].map((d, i) => (
            <Reveal key={d} delay={d}>
              <div className="flex aspect-[3/4] items-end bg-stone p-4">
                <span className="display text-5xl">0{i + 1}</span>
              </div>
            </Reveal>
          ))}
        </div>
      </Section>
    </>
  );
}
