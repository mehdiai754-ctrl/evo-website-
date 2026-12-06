import type { Metadata } from "next";
import Link from "next/link";
import { PageTitle } from "@/components/store/page-title";
import { Accordion } from "@/components/ui/misc";

export const metadata: Metadata = {
  title: "FAQ",
  description: "Delivery, cash on delivery, returns and sizing at EVO.",
  alternates: { canonical: "/faq" },
};

const link = "underline underline-offset-4";

const items = [
  { title: "Where do you deliver?", content: <p>To all 24 governorates of Tunisia. Grand Tunis takes 1–2 business days; the rest of the country 2–4. See <Link href="/policies/shipping" className={link}>shipping</Link>.</p> },
  { title: "How much is delivery?", content: <p>From 7 TND depending on your governorate, and free on orders over 250 TND.</p> },
  { title: "Can I pay cash on delivery?", content: <p>Yes, everywhere. We call or message you to confirm the order before it ships. Card payment is coming soon.</p> },
  { title: "How do I track my order?", content: <p>Use <Link href="/track-order" className={link}>Track order</Link> with the reference from your confirmation and the phone number you used.</p> },
  { title: "What if it does not fit?", content: <p>You have 14 days to return or exchange unworn pieces with their tags. See <Link href="/policies/returns" className={link}>returns</Link>.</p> },
  { title: "How do your sizes run?", content: <p>Most pieces are cut oversized. Each product page has a size guide with measurements in centimetres.</p> },
  { title: "Will a sold-out piece come back?", content: <p>Rarely. We produce in small runs, so when a piece is gone it is usually gone.</p> },
];

export default function FaqPage() {
  return (
    <>
      <PageTitle eyebrow="Help" title="FAQ" />
      <div className="max-w-3xl px-gutter pb-section lg:px-10 lg:pb-section-lg">
        <Accordion items={items} />
      </div>
    </>
  );
}
