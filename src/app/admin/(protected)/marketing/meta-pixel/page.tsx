import type { Metadata } from "next";
import { ActionForm } from "@/components/admin/action-form";
import { SettingsPage } from "../../settings/settings-page";
import { saveMetaPixelAction } from "../../settings/actions";

export const metadata: Metadata = { title: "Meta Pixel" };

export default function MetaPixelPage() {
  return (
    <SettingsPage eyebrow="Marketing" title="Meta Pixel" back={{ href: "/admin/settings", label: "Settings" }}
      intro="Demo mode: the ID is saved for this session only and nothing is tracked. In Phase 2 (B7) the Pixel loads only after the visitor accepts marketing cookies."
      body={({ metaPixel: m }) => (
        <ActionForm action={saveMetaPixelAction} fields={[
          { name: "pixelId", label: "Pixel ID", value: m.pixelId, hint: "15–16 digits, from Meta Events Manager." },
          { name: "enabled", label: "Enable Meta Pixel", type: "checkbox", value: m.enabled },
        ]} />
      )} />
  );
}
