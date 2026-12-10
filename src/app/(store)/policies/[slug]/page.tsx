import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { PageTitle } from "@/components/store/page-title";

// Placeholder text until the client provides their own policies (PLAN.md F7).
const POLICIES: Record<string, { title: string; description: string; sections: [string, string][] }> = {
  shipping: {
    title: "Shipping",
    description: "Delivery rates, times and areas for EVO orders in Tunisia.",
    sections: [
      ["Where we deliver", "We deliver to all 24 governorates of Tunisia. We do not ship internationally yet."],
      ["Rates and times", "Grand Tunis: 7 TND, 1–2 business days. North & Coast: 8 TND, 2–3 business days. Centre & South: 9 TND, 3–4 business days. Delivery is free on orders over 250 TND."],
      ["Order confirmation", "Cash-on-delivery orders are confirmed by phone or message before they are shipped. Unconfirmed orders may be cancelled after 48 hours."],
    ],
  },
  returns: {
    title: "Returns",
    description: "How to return or exchange an EVO order.",
    sections: [
      ["14-day returns", "You can return or exchange unworn, unwashed pieces with their original tags within 14 days of delivery."],
      ["How to return", "Contact us with your order reference. We arrange the pickup or tell you where to drop the parcel."],
      ["Refunds", "Once we receive and check the return, we refund the item price within 7 business days. Original delivery costs are not refunded."],
      ["Exceptions", "Sale items and underwear cannot be returned unless faulty."],
    ],
  },
  privacy: {
    title: "Privacy",
    description: "What personal data EVO collects and how it is used.",
    sections: [
      ["What we collect", "Your name, phone, email and delivery address when you place an order. We do not create customer accounts."],
      ["Why", "To deliver your order, contact you about it, and meet our legal obligations."],
      ["Cookies and analytics", "Analytics and advertising cookies are only set if you accept them in the cookie banner. You can change your choice at any time."],
      ["Your rights", "You can ask us to access, correct or delete your data by contacting us."],
    ],
  },
  terms: {
    title: "Terms",
    description: "The terms of sale for orders placed on the EVO website.",
    sections: [
      ["Prices", "Prices are in Tunisian dinars (TND) and include VAT."],
      ["Orders", "An order is accepted once we confirm it. We may cancel an order if a piece is out of stock or the details cannot be confirmed."],
      ["Payment", "Payment is by cash on delivery only."],
      ["Governing law", "These terms are governed by the laws of Tunisia."],
    ],
  },
};

// Own keys only: "constructor" etc. must 404, not resolve to Object.prototype.
const policy = (slug: string) => (Object.hasOwn(POLICIES, slug) ? POLICIES[slug] : null);

export const generateStaticParams = () => Object.keys(POLICIES).map((slug) => ({ slug }));

export async function generateMetadata({ params }: PageProps<"/policies/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const p = policy(slug);
  return p ? { title: p.title, description: p.description, alternates: { canonical: `/policies/${slug}` } } : {};
}

// params are awaited inside Suspense so the [slug] App Shell prerenders without a URL; Next re-renders it at runtime whenever the store tag is refreshed.
export default function PolicyPage(props: PageProps<"/policies/[slug]">) {
  // A real element, not null: with an empty fallback Next scrolls the new page to the footer while it loads.
  return <Suspense fallback={<div className="min-h-dvh" aria-busy="true" />}><PolicyPageContent {...props} /></Suspense>;
}

async function PolicyPageContent({ params }: PageProps<"/policies/[slug]">) {
  const p = policy((await params).slug);
  if (!p) notFound();
  return (
    <>
      <PageTitle eyebrow="Policy" title={p.title} intro="Sample text — the final policy will be supplied by EVO." />
      <div className="flex max-w-2xl flex-col gap-8 px-gutter pb-section leading-relaxed lg:px-10 lg:pb-section-lg">
        {p.sections.map(([h, body]) => (
          <section key={h}>
            <h2 className="eyebrow">{h}</h2>
            <p className="mt-2 text-ink/80">{body}</p>
          </section>
        ))}
      </div>
    </>
  );
}
