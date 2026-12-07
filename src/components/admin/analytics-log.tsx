"use client";

import { useSyncExternalStore } from "react";
import { LOG_KEY } from "@/lib/analytics";

const read = () => localStorage.getItem(LOG_KEY) ?? "[]";

/** PLAN.md §13 debug panel: what THIS browser handed to the providers. Not proof that Meta or Google received it. */
export function AnalyticsLog() {
  const raw = useSyncExternalStore((cb) => { window.addEventListener("storage", cb); return () => window.removeEventListener("storage", cb); }, read, () => "[]");
  const log = JSON.parse(raw) as { at: string; event: string; to: string[]; path: string }[];
  return (
    <section aria-labelledby="log-title" className="mt-10 max-w-2xl">
      <h2 id="log-title" className="eyebrow">Last events dispatched by this browser</h2>
      <p className="mt-1 text-xs text-muted">
        Dispatched, not confirmed as received. Check Meta Events Manager → Test events or GA4 → DebugView (open the shop with <code>?evo_debug=1</code>) to see what arrived.
      </p>
      {log.length === 0 ? (
        <p className="mt-3 text-sm text-muted">Nothing yet. Accept cookies on the shop in this browser and browse a few pages.</p>
      ) : (
        <ul className="mt-3 divide-y divide-line border border-line text-sm">
          {log.map((e, i) => (
            <li key={i} className="flex flex-wrap justify-between gap-2 px-3 py-2">
              <span><b>{e.event}</b> <span className="text-muted">{e.path}</span></span>
              <span className="text-muted">{e.to.join(" + ")} · {new Date(e.at).toLocaleString()}</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
