import { useId, type ComponentProps, type ReactNode } from "react";

const control =
  "w-full min-h-12 border border-line bg-paper px-4 text-base text-ink placeholder:text-muted transition-colors focus:border-ink focus:outline-none aria-invalid:border-accent";

function Field({ label, error, hint, children }: { label: string; error?: string; hint?: string; children: (id: string, describedBy?: string) => ReactNode }) {
  const id = useId();
  const describedBy = error ? `${id}-error` : hint ? `${id}-hint` : undefined;
  return (
    <div className="flex flex-col gap-2">
      <label htmlFor={id} className="eyebrow">
        {label}
      </label>
      {children(id, describedBy)}
      {error ? (
        <p id={`${id}-error`} className="text-sm text-accent">
          {error}
        </p>
      ) : hint ? (
        <p id={`${id}-hint`} className="text-sm text-muted">
          {hint}
        </p>
      ) : null}
    </div>
  );
}

type Extra = { label: string; error?: string; hint?: string };

export function Input({ label, error, hint, className = "", ...props }: ComponentProps<"input"> & Extra) {
  return (
    <Field label={label} error={error} hint={hint}>
      {(id, d) => <input id={id} aria-invalid={!!error || undefined} aria-describedby={d} className={`${control} ${className}`} {...props} />}
    </Field>
  );
}

export function Textarea({ label, error, hint, className = "", ...props }: ComponentProps<"textarea"> & Extra) {
  return (
    <Field label={label} error={error} hint={hint}>
      {(id, d) => <textarea id={id} aria-invalid={!!error || undefined} aria-describedby={d} className={`${control} min-h-32 py-3 ${className}`} {...props} />}
    </Field>
  );
}

// Native select: best mobile UX and accessibility for free.
export function Select({ label, error, hint, className = "", children, ...props }: ComponentProps<"select"> & Extra) {
  return (
    <Field label={label} error={error} hint={hint}>
      {(id, d) => (
        <div className="relative">
          <select id={id} aria-invalid={!!error || undefined} aria-describedby={d} className={`${control} appearance-none pr-10 ${className}`} {...props}>
            {children}
          </select>
          <span aria-hidden className="pointer-events-none absolute top-1/2 right-4 -translate-y-1/2 text-xs">
            ▾
          </span>
        </div>
      )}
    </Field>
  );
}
