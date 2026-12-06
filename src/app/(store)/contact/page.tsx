import type { Metadata } from "next";
import { ContactForm } from "@/components/store/contact-form";
import { PageTitle } from "@/components/store/page-title";

export const metadata: Metadata = {
  title: "Contact",
  description: "Questions about an order, sizing or a collaboration? Get in touch with EVO.",
  alternates: { canonical: "/contact" },
};

export default function ContactPage() {
  return (
    <>
      <PageTitle eyebrow="Help" title="Contact" intro="Questions about an order, sizing or a collaboration. We reply within one business day." />
      <div className="grid gap-12 px-gutter pb-section lg:grid-cols-[1fr_1.4fr] lg:gap-16 lg:px-10 lg:pb-section-lg">
        <dl className="flex flex-col gap-6 text-sm">
          {[["Email", "hello@evo.tn"], ["Phone / WhatsApp", "+216 00 000 000"], ["Hours", "Mon–Sat, 10:00–18:00"], ["Studio", "Tunis, Tunisia"]].map(([k, v]) => (
            <div key={k}>
              <dt className="eyebrow text-muted">{k}</dt>
              <dd className="mt-1">{v}</dd>
            </div>
          ))}
          <p className="text-xs text-muted">Sample contact details — the client supplies the real ones.</p>
        </dl>
        <ContactForm />
      </div>
    </>
  );
}
