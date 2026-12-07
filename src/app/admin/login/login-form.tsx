"use client";
import { useActionState } from "react";
import { Notice } from "@/components/admin/ui";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/field";
import { signIn } from "./actions";

export function LoginForm() {
  const [state, run, pending] = useActionState(signIn, null);
  return (
    <form action={run} className="mt-6 flex flex-col gap-5">
      {state?.error && <Notice tone="error">{state.error}</Notice>}
      <Input label="Email" name="email" type="email" autoComplete="username" required />
      <Input label="Password" name="password" type="password" autoComplete="current-password" required />
      <Button type="submit" disabled={pending}>{pending ? "Signing in…" : "Sign in"}</Button>
    </form>
  );
}
