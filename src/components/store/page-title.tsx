import type { ReactNode } from "react";

export function PageTitle({ eyebrow, title, intro, children }: { eyebrow?: string; title: string; intro?: string; children?: ReactNode }) {
  return (
    <header className="px-gutter pt-10 pb-8 lg:px-10 lg:pt-16 lg:pb-12">
      {eyebrow && <p className="eyebrow text-muted">{eyebrow}</p>}
      <h1 className="display mt-2 text-6xl break-words lg:text-9xl">{title}</h1>
      {intro && <p className="mt-4 max-w-md text-sm text-ink/80">{intro}</p>}
      {children && <div className="mt-8 max-w-2xl">{children}</div>}
    </header>
  );
}
