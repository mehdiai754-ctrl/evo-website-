import type { Metadata } from "next";
import { ActionForm } from "@/components/admin/action-form";
import { AdminHeader } from "@/components/admin/ui";
import { changePasswordAction } from "./actions";

export const metadata: Metadata = { title: "Account" };

export default function AccountPage() {
  return (
    <>
      <AdminHeader eyebrow="Account" title="Change password" />
      <div className="max-w-md">
      <ActionForm action={changePasswordAction} compact submit="Change password" fields={[
        { name: "current", label: "Current password", type: "password", autoComplete: "current-password", required: true },
        { name: "next", label: "New password", type: "password", autoComplete: "new-password", hint: "At least 12 characters.", required: true },
        { name: "confirm", label: "Repeat new password", type: "password", autoComplete: "new-password", required: true },
      ]} />
      </div>
    </>
  );
}
