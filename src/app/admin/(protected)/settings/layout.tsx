import { Suspense, type ReactNode } from "react";
import { AdminGate } from "@/components/admin/gate";

export default function OwnerOnly({ children }: { children: ReactNode }) {
  return <Suspense><AdminGate min="owner">{children}</AdminGate></Suspense>;
}