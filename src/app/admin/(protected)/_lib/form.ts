import "server-only";
import { updateTag } from "next/cache";
import type { z } from "zod";
import { STORE_TAG } from "@/server/data";

/** What admin form actions return. `values` echoes the submission: React resets forms after an action and inputs fall back to these. */
export type FormState = { ok?: string; error?: string; fieldErrors?: Record<string, string>; values?: Record<string, string[]> } | null;

export const echo = (fd: FormData) => Object.fromEntries([...new Set(fd.keys())].map((k) => [k, fd.getAll(k).map(String)]));

/** Fields named in `many` are read with getAll (checkbox groups); the rest as single values. */
export function parseForm<S extends z.ZodType>(schema: S, fd: FormData, many: string[] = []):
  { ok: true; data: z.output<S> } | { ok: false; state: FormState } {
  const raw: Record<string, unknown> = Object.fromEntries(fd);
  for (const k of many) raw[k] = fd.getAll(k).map(String);
  const parsed = schema.safeParse(raw);
  if (parsed.success) return { ok: true, data: parsed.data };
  const fieldErrors: Record<string, string> = {};
  for (const i of parsed.error.issues) fieldErrors[String(i.path[0] ?? "form")] ??= i.message;
  return { ok: false, state: { error: "Please check the highlighted fields.", fieldErrors, values: echo(fd) } };
}

export const failed = (fd: FormData, error: string, field?: string): FormState =>
  ({ error, fieldErrors: field ? { [field]: error } : undefined, values: echo(fd) });

/** Every storefront read is tagged STORE_TAG: one call refreshes the whole store after an admin save. */
export const refreshStore = () => updateTag(STORE_TAG);
