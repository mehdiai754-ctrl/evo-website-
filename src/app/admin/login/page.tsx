import type { Metadata } from "next";
import Link from "next/link";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Sign in" };

export default function AdminLoginPage() {
  return (
    <main className="flex flex-1 items-center justify-center bg-stone px-gutter py-16">
      <div className="w-full max-w-sm bg-paper p-8">
        <p className="eyebrow text-muted">EVO Admin</p>
        <h1 className="display mt-2 text-5xl">Sign in</h1>
        <LoginForm />
        <Link href="/" className="eyebrow mt-6 inline-block text-muted hover:text-ink">← Back to store</Link>
      </div>
    </main>
  );
}
