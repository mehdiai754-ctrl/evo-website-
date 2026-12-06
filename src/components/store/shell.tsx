import Image from "next/image";
import Link from "next/link";
import { listCollections } from "@/server/data";
// Whitespace-only crop of the untouched evo-logo-original.jpeg (PLAN.md §2).
import cropped from "../../../public/brand/evo-logo-cropped.jpeg";
import { Sheet } from "@/components/ui/sheet";
import { CartDrawer } from "./cart-view";

export function Logo({ className = "" }: { className?: string }) {
  // JPEG on white: only ever place on paper backgrounds until an SVG/transparent PNG is supplied.
  return (
    <Link href="/" aria-label="EVO — home" className={`block ${className}`}>
      <Image src={cropped} alt="EVO" priority className="h-auto w-full" sizes="120px" />
    </Link>
  );
}

export function AnnouncementBar() {
  return (
    <div className="grain bg-ink text-paper">
      <p className="eyebrow px-gutter py-2.5 text-center text-[0.625rem]">
        Free delivery across Tunisia over 250 TND <span className="mx-2 text-muted">/</span> Cash on delivery
      </p>
    </div>
  );
}

const navLink = "eyebrow relative py-2 after:absolute after:inset-x-0 after:bottom-1 after:h-px after:origin-left after:scale-x-0 after:bg-ink after:transition-transform after:duration-300 hover:after:scale-x-100";

export async function Header() {
  const collections = (await listCollections()).slice(0, 3);
  const links = [{ href: "/shop", label: "Shop all" }, ...collections.map((c) => ({ href: `/collections/${c.slug}`, label: c.name })), { href: "/lookbook", label: "Lookbook" }];

  return (
    <header className="sticky top-0 z-40 border-b border-line bg-paper">
      <div className="mx-auto grid h-16 max-w-[90rem] grid-cols-[1fr_auto_1fr] items-center px-gutter lg:h-20 lg:px-10">
        <nav aria-label="Main" className="flex items-center">
          <Sheet
            title="Menu"
            side="left"
            triggerLabel="Open menu"
            triggerClassName="eyebrow -ml-2 p-2 lg:hidden"
            trigger={
              <span aria-hidden className="flex w-5 flex-col gap-1.5">
                <span className="h-px bg-ink" />
                <span className="h-px bg-ink" />
              </span>
            }
          >
            <ul className="flex flex-col gap-1">
              {links.map((l) => (
                <li key={l.href}>
                  <Link href={l.href} className="display block py-2 text-5xl">
                    {l.label}
                  </Link>
                </li>
              ))}
            </ul>
            <ul className="mt-10 flex flex-col gap-3 border-t border-line pt-6">
              {[["/search", "Search"], ["/track-order", "Track order"], ["/contact", "Contact"]].map(([href, label]) => (
                <li key={href}>
                  <Link href={href} className="eyebrow">
                    {label}
                  </Link>
                </li>
              ))}
            </ul>
          </Sheet>
          <ul className="hidden items-center gap-7 lg:flex">
            {links.map((l) => (
              <li key={l.href}>
                <Link href={l.href} className={navLink}>
                  {l.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        <Logo className="w-20 lg:w-24" />
        <div className="flex items-center justify-end gap-5 lg:gap-7">
          <Link href="/search" className={`${navLink} hidden sm:block`}>
            Search
          </Link>
          <CartDrawer className={navLink} />
        </div>
      </div>
    </header>
  );
}

const footerCols = [
  { title: "Shop", links: [["/shop", "Shop all"], ["/lookbook", "Lookbook"], ["/search", "Search"]] },
  { title: "Help", links: [["/track-order", "Track order"], ["/faq", "FAQ"], ["/contact", "Contact"], ["/policies/shipping", "Shipping"], ["/policies/returns", "Returns"]] },
  { title: "EVO", links: [["/about", "About"], ["/policies/privacy", "Privacy"], ["/policies/terms", "Terms"]] },
];

export function Footer() {
  return (
    <footer className="grain mt-auto bg-ink text-paper">
      <div className="page-grid mx-auto max-w-[90rem] gap-y-12 py-section lg:py-24">
        <div className="col-span-4 lg:col-span-5">
          <p className="font-serif text-4xl leading-tight italic lg:text-5xl">Built in Tunis. Worn everywhere.</p>
          <p className="mt-6 max-w-sm text-sm text-paper/60">Streetwear in small runs. Delivery to all 24 governorates, cash on delivery or card.</p>
        </div>
        {footerCols.map((col) => (
          <nav key={col.title} aria-label={col.title} className="col-span-2 lg:col-span-2">
            <h2 className="eyebrow text-paper/50">{col.title}</h2>
            <ul className="mt-4 flex flex-col gap-2.5 text-sm">
              {col.links.map(([href, label]) => (
                <li key={href}>
                  <Link href={href} className="hover:underline underline-offset-4">
                    {label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        ))}
      </div>
      <div className="overflow-hidden border-t border-paper/15">
        <p aria-hidden className="display translate-y-[18%] text-center text-[34vw] leading-none text-paper/[0.07] select-none">
          EVO
        </p>
      </div>
      <div className="flex flex-col gap-2 border-t border-paper/15 px-gutter py-5 text-xs text-paper/50 sm:flex-row sm:justify-between lg:px-10">
        <p>© EVO. Prices in TND, VAT included.</p>
        <p>Instagram · TikTok</p>
      </div>
    </footer>
  );
}

export function DemoLabel() {
  return (
    <p className="eyebrow fixed bottom-3 left-3 z-30 bg-paper px-2 py-1 text-[0.5625rem] text-ink shadow-[0_0_0_1px_var(--color-ink)]">
      Demo — sample data
    </p>
  );
}
