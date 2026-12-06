import "server-only";
import { revalidatePath } from "next/cache";
import type { z } from "zod";
import { listAdminCollections, listAdminLookbooks } from "@/server/data";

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

/**
 * Refresh the storefront pages a save affects: "/" and "/shop" plus concrete paths.
 * Never revalidatePath("/", "layout"): it re-prerenders the [slug] fallback shells at runtime, which fail under cacheComponents.
 */
export function revalidateStore(...paths: (string | null | undefined)[]) {
  for (const p of new Set(["/", "/shop", ...paths.filter((x): x is string => !!x)])) revalidatePath(p);
}

/** Product changes also show on every collection and lookbook page (cards, "shop the look"). */
export async function revalidateCatalog(...productSlugs: (string | null | undefined)[]) {
  const [cs, ls] = await Promise.all([listAdminCollections(), listAdminLookbooks()]);
  revalidateStore("/lookbook", ...cs.map((c) => `/collections/${c.slug}`), ...ls.map((l) => `/lookbook/${l.slug}`), ...productSlugs.map((s) => s && `/products/${s}`));
}
