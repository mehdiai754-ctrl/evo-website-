import type { Metadata } from "next";
import { ActionForm } from "@/components/admin/action-form";
import { SettingsPage } from "../settings-page";
import { saveStoreAction } from "../actions";

export const metadata: Metadata = { title: "Store settings" };

export default function StoreSettingsPage() {
  return (
    <SettingsPage eyebrow="Settings" title="Store" back={{ href: "/admin/settings", label: "Settings" }} body={({ store: s }) => (
      <ActionForm action={saveStoreAction} fields={[
        { name: "name", label: "Store name", value: s.name, required: true, maxLength: 60 },
        { name: "email", label: "Contact email", type: "email", value: s.email, required: true },
        { name: "phone", label: "Contact phone", value: s.phone, required: true },
        { name: "instagram", label: "Instagram", value: s.instagram, maxLength: 60 },
        { name: "address", label: "Address", value: s.address, maxLength: 200, wide: true },
        { name: "announcement", label: "Announcement bar", value: s.announcement, maxLength: 120, wide: true, hint: "Empty hides the bar." },
      ]} />
    )} />
  );
}
