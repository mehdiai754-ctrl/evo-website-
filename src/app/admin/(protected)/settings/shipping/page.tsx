import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { ActionForm } from "@/components/admin/action-form";
import { AdminHeader } from "@/components/admin/ui";
import { listGovernorates, listShippingZones } from "@/server/data";
import { saveZoneAction } from "../actions";
import { requireAdmin } from "@/server/auth/require-admin";

export const metadata: Metadata = { title: "Shipping settings" };

export default function ShippingSettingsPage() {
  return (
    <>
      <Link href="/admin/settings" className="eyebrow text-muted hover:text-ink">← Settings</Link>
      <AdminHeader eyebrow="Settings" title="Shipping" />
      <p className="max-w-2xl text-sm text-muted">Rates apply at checkout straight away.</p>
      <Suspense fallback={<p className="text-sm text-muted">Loading…</p>}>
        <Zones />
      </Suspense>
    </>
  );
}

async function Zones() {
  await requireAdmin("owner"); // the layout gate does not stop this segment rendering
  await connection();
  const [zones, govs] = await Promise.all([listShippingZones(), listGovernorates()]);
  const tnd = (m: number | null) => (m === null ? "" : String(m / 1000));
  return (
    <div className="grid gap-5 lg:grid-cols-3">
      {zones.map((z) => (
        <section key={z.id} aria-labelledby={`zone-${z.id}`} className="flex flex-col gap-4 border border-line p-5">
          <h2 id={`zone-${z.id}`} className="eyebrow">{z.name}</h2>
          <p className="text-xs text-muted">{govs.filter((g) => g.zoneId === z.id).map((g) => g.name).join(", ")}</p>
          <ActionForm action={saveZoneAction} compact submit={`Save ${z.name}`} fields={[
            { name: "id", label: "", type: "hidden", value: z.id },
            { name: "rate", label: "Rate (TND)", type: "number", step: "0.001", value: tnd(z.rateMillimes), required: true },
            { name: "freeThreshold", label: "Free from (TND, optional)", type: "number", step: "0.001", value: tnd(z.freeThresholdMillimes), hint: "Empty = never free." },
            { name: "etaText", label: "Delivery time", value: z.etaText, required: true, maxLength: 60 },
          ]} />
        </section>
      ))}
    </div>
  );
}
