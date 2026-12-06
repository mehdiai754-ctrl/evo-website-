import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { PromoForm } from "@/components/admin/promo-form";
import { AdminHeader } from "@/components/admin/ui";

export const metadata: Metadata = { title: "New promo code" };

export default function NewPromoCodePage() {
  return (
    <>
      <Link href="/admin/promo-codes" className="eyebrow text-muted hover:text-ink">← Promo codes</Link>
      <AdminHeader eyebrow="Marketing" title="New promo code" />
      <Suspense fallback={<p className="text-sm text-muted">Loading…</p>}>
        <Form />
      </Suspense>
    </>
  );
}

async function Form() {
  await connection(); // "today" is per request, not build time
  return <PromoForm today={new Date().toISOString().slice(0, 10)} />;
}
