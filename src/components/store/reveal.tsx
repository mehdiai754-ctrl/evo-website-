import type { CSSProperties, ReactNode } from "react";

// Scroll reveal in CSS only (globals.css `.reveal`): no JS, so content is never hidden waiting for hydration.
export function Reveal({ children, delay = 0, className }: { children: ReactNode; delay?: number; className?: string }) {
  return (
    <div className={`reveal ${className ?? ""}`} style={{ "--reveal-delay": delay } as CSSProperties}>
      {children}
    </div>
  );
}
