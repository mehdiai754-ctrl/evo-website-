import type { Metadata } from "next";
import { PageTitle } from "@/components/store/page-title";
import { TrackOrderForm } from "@/components/store/track-order-form";

export const metadata: Metadata = { title: "Track order", description: "Check the status of your EVO order with its reference and phone number.", alternates: { canonical: "/track-order" } };

export default function TrackOrderPage() {
  return (
    <>
      <PageTitle title="Track order" intro="Enter the reference from your confirmation and the phone number used at checkout." />
      <TrackOrderForm />
    </>
  );
}
