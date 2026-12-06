import type { Metadata } from "next";
import { ActionForm } from "@/components/admin/action-form";
import { SettingsPage } from "../settings-page";
import { savePaymentsAction } from "../actions";

export const metadata: Metadata = { title: "Payment settings" };

export default function PaymentSettingsPage() {
  return (
    <SettingsPage eyebrow="Settings" title="Payments" back={{ href: "/admin/settings", label: "Settings" }}
      intro="Konnect card payments go live in Phase 2 (B6); until then checkout offers cash on delivery only, whatever is set here."
      body={({ payments: p }) => (
        <ActionForm action={savePaymentsAction} compact fields={[
          { name: "codEnabled", label: "Cash on delivery", type: "checkbox", value: p.codEnabled },
          { name: "konnectEnabled", label: "Konnect (card, e-dinar)", type: "checkbox", value: p.konnectEnabled },
        ]} />
      )} />
  );
}
