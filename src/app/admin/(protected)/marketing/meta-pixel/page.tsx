import type { Metadata } from "next";
import { ActionForm } from "@/components/admin/action-form";
import { AnalyticsLog } from "@/components/admin/analytics-log";
import { SettingsPage } from "../../settings/settings-page";
import { saveMetaPixelAction } from "../../settings/actions";

export const metadata: Metadata = { title: "Meta Pixel" };

export default function MetaPixelPage() {
  return (
    <SettingsPage eyebrow="Marketing" title="Meta Pixel" back={{ href: "/admin/settings", label: "Settings" }}
      intro="The Pixel loads only for visitors who accept marketing cookies. COD orders are sent as Purchase when placed (“order placed, COD not collected”) — see ANALYTICS_POLICY.md."
      body={({ metaPixel: m }) => (
        <>
        <ActionForm action={saveMetaPixelAction} fields={[
          { name: "pixelId", label: "Pixel ID", value: m.pixelId, hint: "15–16 digits, from Meta Events Manager." },
          { name: "enabled", label: "Enable Meta Pixel", type: "checkbox", value: m.enabled },
        ]} />
        <AnalyticsLog />
        </>
      )} />
  );
}
