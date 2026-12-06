"use client";
import { useActionState } from "react";
import type { FormState } from "@/app/admin/(protected)/_lib/form";
import { Notice } from "@/components/admin/ui";
import { Button } from "@/components/ui/button";
import { Input, Select, Textarea } from "@/components/ui/field";

export type FieldSpec = {
  name: string;
  label: string;
  type?: "text" | "number" | "email" | "url" | "textarea" | "select" | "checkbox" | "checkboxes" | "hidden";
  value?: string | number | boolean | string[] | null;
  options?: { value: string; label: string }[];
  hint?: string;
  step?: string;
  required?: boolean;
  maxLength?: number;
  /** Span both grid columns. */
  wide?: boolean;
};

/** Declarative admin form for server pages: specs are plain data, the server action does all validation. */
export function ActionForm({ action, fields, submit = "Save", compact = false }: {
  action: (state: FormState, fd: FormData) => Promise<FormState>; fields: FieldSpec[]; submit?: string; compact?: boolean;
}) {
  const [state, run, pending] = useActionState(action, null);
  const e = state?.fieldErrors ?? {};
  const sent = state?.values;
  const one = (f: FieldSpec) => sent?.[f.name]?.[0] ?? (f.value == null ? "" : String(f.value));

  return (
    <form action={run} noValidate className={`flex flex-col gap-5 ${compact ? "" : "max-w-3xl"}`}>
      {state?.error && <Notice tone="error">{state.error}</Notice>}
      {state?.ok && !state.error && <Notice>{state.ok}</Notice>}
      <div className={`grid gap-5 ${compact ? "" : "sm:grid-cols-2"}`}>
        {fields.map((f) => {
          const span = f.wide ? "sm:col-span-2" : "";
          switch (f.type) {
            case "hidden":
              return <input key={f.name} type="hidden" name={f.name} value={String(f.value ?? "")} />;
            case "textarea":
              return <div key={f.name} className={span}><Textarea label={f.label} name={f.name} defaultValue={one(f)} hint={f.hint} error={e[f.name]} maxLength={f.maxLength} required={f.required} /></div>;
            case "select":
              return (
                <div key={f.name} className={span}>
                  <Select label={f.label} name={f.name} defaultValue={one(f)} hint={f.hint} error={e[f.name]}>
                    {f.options?.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                  </Select>
                </div>
              );
            case "checkbox":
              return (
                <label key={f.name} className={`flex items-center gap-3 self-end text-sm ${span}`}>
                  <input type="checkbox" name={f.name} defaultChecked={sent ? sent[f.name]?.[0] === "on" : !!f.value} className="size-5 accent-ink" />
                  {f.label}
                  {e[f.name] && <span className="text-accent">— {e[f.name]}</span>}
                </label>
              );
            case "checkboxes": {
              const chosen = new Set(sent ? sent[f.name] ?? [] : (f.value as string[] | undefined) ?? []);
              return (
                <fieldset key={f.name} className="flex flex-col gap-2 sm:col-span-2">
                  <legend className="eyebrow mb-2">{f.label}</legend>
                  {f.hint && <p className="text-sm text-muted">{f.hint}</p>}
                  <div className="grid max-h-72 gap-2 overflow-y-auto border border-line p-3 sm:grid-cols-2">
                    {f.options?.map((o) => (
                      <label key={o.value} className="flex items-center gap-3 text-sm">
                        <input type="checkbox" name={f.name} value={o.value} defaultChecked={chosen.has(o.value)} className="size-4 accent-ink" />
                        {o.label}
                      </label>
                    ))}
                  </div>
                </fieldset>
              );
            }
            default:
              return (
                <div key={f.name} className={span}>
                  <Input label={f.label} name={f.name} type={f.type ?? "text"} step={f.step} inputMode={f.type === "number" ? "decimal" : undefined}
                    defaultValue={one(f)} hint={f.hint} error={e[f.name]} required={f.required} maxLength={f.maxLength} />
                </div>
              );
          }
        })}
      </div>
      <Button type="submit" disabled={pending} className="self-start">{pending ? "Saving…" : submit}</Button>
    </form>
  );
}
