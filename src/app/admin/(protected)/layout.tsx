import Link from "next/link";
import { Suspense, type ReactNode } from "react";
import { AdminGate } from "@/components/admin/gate";
import { AdminNav, NavList } from "@/components/admin/nav";
import { signOut } from "../login/actions";

export default function AdminShell({ children }: { children: ReactNode }) {
  return (
    <div className="flex flex-1 flex-col lg:flex-row">
      <a href="#admin-main" className="eyebrow sr-only z-50 bg-ink p-3 text-paper focus:not-sr-only focus:fixed focus:top-2 focus:left-2">
        Skip to content
      </a>
      <aside className="flex flex-col gap-4 border-b border-line p-4 lg:sticky lg:top-0 lg:h-dvh lg:w-60 lg:shrink-0 lg:border-r lg:border-b-0 lg:p-6">
        <div className="flex items-center justify-between lg:flex-col lg:items-start lg:gap-2">
          <Link href="/admin/dashboard" className="display text-3xl">EVO Admin</Link>
        </div>
        <Suspense fallback={<NavList path="" />}>
          <AdminNav />
        </Suspense>
        <div className="flex gap-4 lg:mt-auto lg:flex-col lg:gap-2">
          <Link href="/" className="eyebrow text-muted hover:text-ink">View store ↗</Link>
          <form action={signOut}><button type="submit" className="eyebrow text-muted hover:text-ink">Sign out</button></form>
        </div>
      </aside>
      <main id="admin-main" className="flex min-w-0 flex-1 flex-col gap-8 p-4 lg:p-10">
        <Suspense><AdminGate>{children}</AdminGate></Suspense>
      </main>
    </div>
  );
}
