import type { Metadata } from "next";
import { ActionForm } from "@/components/admin/action-form";
import { AnalyticsLog } from "@/components/admin/analytics-log";
import { SettingsPage } from "../../settings/settings-page";
import { saveGa4Action } from "../../settings/actions";

export const metadata: Metadata = { title: "Google Analytics" };

export default function GoogleAnalyticsPage() {
  return (
    <SettingsPage eyebrow="Marketing" title="Google Analytics" back={{ href: "/admin/settings", label: "Settings" }}
      intro="GA4 loads only for visitors who accept analytics cookies. COD orders are sent as a purchase when placed (“order placed, COD not collected”) — see ANALYTICS_POLICY.md. Store revenue never comes from GA4."
      body={({ ga4: g }) => (
        <>
        <ActionForm action={saveGa4Action} fields={[
          { name: "measurementId", label: "Measurement ID", value: g.measurementId, hint: "G-XXXXXXXXXX, from GA4 → Admin → Data streams." },
          { name: "enabled", label: "Enable GA4", type: "checkbox", value: g.enabled },
        ]} />
        <AnalyticsLog />
        </>
      )} />
  );
}
