import type { Metadata } from "next";
import Link from "next/link";
import { AdminHeader } from "@/components/admin/ui";

export const metadata: Metadata = { title: "Settings" };

const AREAS = [
  { href: "/admin/settings/store", title: "Store", text: "Name, contact details, socials and the announcement bar." },
  { href: "/admin/settings/shipping", title: "Shipping", text: "Zone rates, free-delivery thresholds and delivery times." },
  { href: "/admin/settings/payments", title: "Payments", text: "Cash on delivery and Konnect card payments." },
  { href: "/admin/marketing/meta-pixel", title: "Meta Pixel", text: "Pixel ID for Facebook and Instagram ads." },
  { href: "/admin/marketing/google-analytics", title: "Google Analytics", text: "GA4 Measurement ID." },
];

export default function SettingsIndex() {
  return (
    <>
      <AdminHeader eyebrow="Settings" title="Settings" />
      <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {AREAS.map((a) => (
          <li key={a.href}>
            <Link href={a.href} className="flex h-full flex-col gap-2 border border-line p-5 hover:border-ink">
              <span className="eyebrow">{a.title} →</span>
              <span className="text-sm text-muted">{a.text}</span>
            </Link>
          </li>
        ))}
      </ul>
    </>
  );
}
