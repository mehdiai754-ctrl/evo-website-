import type { Metadata } from "next";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/field";
import { demoLogin } from "./actions";

export const metadata: Metadata = { title: "Sign in" };

export default function AdminLoginPage() {
  return (
    <main className="flex flex-1 items-center justify-center bg-stone px-gutter py-16">
      <div className="w-full max-w-sm bg-paper p-8">
        <p className="eyebrow text-muted">EVO Admin</p>
        <h1 className="display mt-2 text-5xl">Sign in</h1>
        <p className="mt-4 border border-ink p-3 text-xs">Demo mode — any details work. Real sign-in arrives with the backend.</p>
        {/* No name attributes: nothing typed here is sent anywhere in the demo. */}
        <form action={demoLogin} className="mt-6 flex flex-col gap-5">
          <Input label="Email" type="email" autoComplete="username" />
          <Input label="Password" type="password" autoComplete="current-password" />
          <Button type="submit">Sign in</Button>
        </form>
        <Link href="/" className="eyebrow mt-6 inline-block text-muted hover:text-ink">← Back to store</Link>
      </div>
    </main>
  );
}
