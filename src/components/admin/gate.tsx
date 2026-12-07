import type { ReactNode } from "react";
import { requireAdmin } from "@/server/auth/require-admin";
import type { AdminRole } from "@/server/auth/admin";

/** Renders children only for an admin with at least `min` role. Wrap in <Suspense>: it reads cookies. */
export async function AdminGate({ min = "staff", children }: { min?: AdminRole; children: ReactNode }) {
  await requireAdmin(min);
  return children;
}
