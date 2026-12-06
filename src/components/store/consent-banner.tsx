"use client";

import { useSyncExternalStore } from "react";
import { Button } from "@/components/ui/button";

// UI only in Phase 1: stores the choice locally. Phase 2 (B7) feeds it into consent.service and the analytics dispatcher.
const KEY = "evo-consent";
const EVENT = "evo-consent-change";

const subscribe = (cb: () => void) => {
  window.addEventListener(EVENT, cb);
  return () => window.removeEventListener(EVENT, cb);
};
const read = () => {
  try {
    return localStorage.getItem(KEY);
  } catch {
    return "unavailable"; // storage blocked: don't nag on every page
  }
};

function choose(value: "granted" | "denied") {
  try {
    localStorage.setItem(KEY, value);
  } catch {}
  window.dispatchEvent(new Event(EVENT));
}

export function ConsentBanner() {
  const choice = useSyncExternalStore(subscribe, read, () => "ssr");
  if (choice !== null) return null;

  return (
    <section aria-label="Cookie consent" className="fixed inset-x-3 bottom-3 z-50 border border-ink bg-paper p-5 sm:left-auto sm:w-[26rem]">
      <p className="eyebrow">Cookies</p>
      <p className="mt-2 text-sm leading-relaxed text-ink/80">
        We use analytics and advertising cookies (Meta, Google) to understand what you like. Nothing is loaded until you say yes.
      </p>
      <div className="mt-4 grid grid-cols-2 gap-2">
        <Button variant="outline" onClick={() => choose("denied")}>
          Decline
        </Button>
        <Button onClick={() => choose("granted")}>Accept</Button>
      </div>
    </section>
  );
}
