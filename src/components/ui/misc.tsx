import type { ReactNode } from "react";
import { formatTND, type Millimes } from "@/lib/money";

export function Price({ millimes, saleMillimes, className = "" }: { millimes: Millimes; saleMillimes?: Millimes | null; className?: string }) {
  if (saleMillimes == null) return <span className={`tabular-nums ${className}`}>{formatTND(millimes)}</span>;
  return (
    <span className={`inline-flex items-baseline gap-2 tabular-nums ${className}`}>
      <span className="text-accent">{formatTND(saleMillimes)}</span>
      <s className="text-muted">
        <span className="sr-only">Was </span>
        {formatTND(millimes)}
      </s>
    </span>
  );
}

const badgeTones = {
  ink: "bg-ink text-paper",
  outline: "border border-ink text-ink",
  sale: "bg-accent text-paper",
  muted: "bg-stone text-ink",
} as const;

export function Badge({ tone = "ink", children }: { tone?: keyof typeof badgeTones; children: ReactNode }) {
  return <span className={`eyebrow inline-flex items-center px-2 py-1 text-[0.625rem] ${badgeTones[tone]}`}>{children}</span>;
}

// Native <details>: keyboard and screen-reader support built in.
export function Accordion({ items }: { items: { title: string; content: ReactNode }[] }) {
  return (
    <div className="border-t border-line">
      {items.map((item) => (
        <details key={item.title} className="group border-b border-line">
          <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between eyebrow">
            {item.title}
            <span aria-hidden className="text-base transition-transform duration-300 group-open:rotate-45">
              +
            </span>
          </summary>
          <div className="pb-6 text-sm leading-relaxed text-ink/80">{item.content}</div>
        </details>
      ))}
    </div>
  );
}
