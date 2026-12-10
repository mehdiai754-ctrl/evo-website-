import Link from "next/link";
import { Suspense, type ReactNode } from "react";
import { AdminHeader } from "@/components/admin/ui";
import { requireAdmin } from "@/server/auth/require-admin";
import { getSettings, type StoreSettings } from "@/server/data";

/** Header + back link + a body that reads settings per request. */
export function SettingsPage({ eyebrow, title, back, intro, body }: {
  eyebrow: string; title: string; back?: { href: string; label: string }; intro?: ReactNode; body: (s: StoreSettings) => ReactNode;
}) {
  return (
    <>
      {back && <Link href={back.href} className="eyebrow text-muted hover:text-ink">← {back.label}</Link>}
      <AdminHeader eyebrow={eyebrow} title={title} />
      {intro && <div className="max-w-2xl text-sm text-muted">{intro}</div>}
      <Suspense fallback={<p className="text-sm text-muted">Loading…</p>}>
        <Body render={body} />
      </Suspense>
    </>
  );
}

async function Body({ render }: { render: (s: StoreSettings) => ReactNode }) {
  await requireAdmin("owner");
  return render(await getSettings());
}
