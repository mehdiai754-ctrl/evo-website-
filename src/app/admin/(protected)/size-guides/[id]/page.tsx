import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { AdminHeader, Notice } from "@/components/admin/ui";
import { FitChartForm } from "@/components/admin/fit-chart-form";
import { getSizeGuide } from "@/server/data";
import { requireAdmin } from "@/server/auth/require-admin";

export const metadata: Metadata = { title: "Size guide" };

export default function SizeGuidePage(props: PageProps<"/admin/size-guides/[id]">) {
  return (
    <Suspense fallback={<p className="text-sm text-muted">Loading…</p>}>
      <Detail {...props} />
    </Suspense>
  );
}

async function Detail({ params, searchParams }: PageProps<"/admin/size-guides/[id]">) {
  await requireAdmin(); // the layout gate does not stop this segment rendering
  await connection();
  const { id } = await params;
  const { done } = await searchParams;
  const g = await getSizeGuide(id);
  if (!g) notFound();
  return (
    <>
      <Link href="/admin/size-guides" className="eyebrow text-muted hover:text-ink">← Size guides</Link>
      <AdminHeader eyebrow="Size guide" title={g.name} />
      {typeof done === "string" && <Notice>{done}</Notice>}
      {g.hasInvalidChart && <Notice tone="error">The stored fit chart is invalid, so Find my size is off. Saving this form replaces it.</Notice>}
      <FitChartForm id={g.id} sizes={g.sizes} chart={g.fitChart} />
    </>
  );
}
