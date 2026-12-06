import type { Metadata } from "next";
import { ActionForm } from "@/components/admin/action-form";
import { SettingsPage } from "../../settings/settings-page";
import { saveGa4Action } from "../../settings/actions";

export const metadata: Metadata = { title: "Google Analytics" };

export default function GoogleAnalyticsPage() {
  return (
    <SettingsPage eyebrow="Marketing" title="Google Analytics" back={{ href: "/admin/settings", label: "Settings" }}
      intro="Demo mode: the ID is saved for this session only and nothing is tracked. In Phase 2 (B7) GA4 loads only after the visitor accepts analytics cookies."
      body={({ ga4: g }) => (
        <ActionForm action={saveGa4Action} fields={[
          { name: "measurementId", label: "Measurement ID", value: g.measurementId, hint: "G-XXXXXXXXXX, from GA4 → Admin → Data streams." },
          { name: "enabled", label: "Enable GA4", type: "checkbox", value: g.enabled },
        ]} />
      )} />
  );
}
