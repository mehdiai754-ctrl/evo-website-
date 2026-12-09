import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { PromoForm } from "@/components/admin/promo-form";
import { tunisLocal } from "@/lib/validation/promo";
import { AdminHeader } from "@/components/admin/ui";
import { requireAdmin } from "@/server/auth/require-admin";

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
  await requireAdmin(); // the layout gate does not stop this segment rendering
  await connection(); // "now" is per request, not build time
  return <PromoForm now={tunisLocal(new Date().toISOString())} />;
}
