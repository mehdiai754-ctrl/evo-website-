"use client";

import { usePathname } from "next/navigation";
import { useEffect, useState, useSyncExternalStore } from "react";
import { Button } from "@/components/ui/button";
import { claimPurchaseAction } from "@/app/(store)/checkout/actions";
import { configure, consentSnapshot, subscribeConsent, track, writeConsent, type CommerceEvent, type TrackingConfig } from "@/lib/analytics";

const useConsent = () => useSyncExternalStore(subscribeConsent, consentSnapshot, () => "ssr");

/** Sets the tracking config, loads providers once consent allows, and sends page_view on every route (and when consent is first given). */
export function Analytics({ config }: { config: TrackingConfig }) {
  const pathname = usePathname();
  const consent = useConsent();
  useEffect(() => {
    if (new URLSearchParams(location.search).get("evo_debug") === "1") sessionStorage.setItem("evo_debug", "1");
    configure(config);
    track({ name: "page_view" });
  }, [config, pathname, consent]);
  return null;
}

/** Fires one event when mounted (e.g. view_item, purchase). Deduping is the dispatcher's job. */
export function TrackEvent({ event }: { event: CommerceEvent }) {
  useEffect(() => track(event), [event]);
  return null;
}

/** Claims the order's one-time Purchase on the server, then fires it. A second render, reload or other tab gets false. */
export function TrackPurchase({ event, token }: { event: Extract<CommerceEvent, { name: "purchase" }>; token: string }) {
  useEffect(() => {
    claimPurchaseAction(event.eventId, token).then((ok) => ok && track(event), () => {});
  }, [event, token]);
  return null;
}

export function CookieSettingsButton() {
  return (
    <button type="button" onClick={() => writeConsent(null)} className="hover:underline underline-offset-4">
      Cookie settings
    </button>
  );
}

export function ConsentBanner() {
  const choice = useConsent();
  const [analytics, setAnalytics] = useState(false);
  const [marketing, setMarketing] = useState(false);
  const [choosing, setChoosing] = useState(false);
  if (choice !== null) return null;

  const box = "flex items-start gap-3 text-sm";
  return (
    <section aria-label="Cookie consent" className="fixed inset-x-3 bottom-3 z-50 border border-ink bg-paper p-5 sm:left-auto sm:w-[26rem]">
      <p className="eyebrow">Cookies</p>
      <p className="mt-2 text-sm leading-relaxed text-ink/80">
        We use analytics and advertising cookies (Google, Meta) to understand what you like. Nothing is loaded until you say yes.{" "}
        {!choosing && <button type="button" onClick={() => setChoosing(true)} className="underline underline-offset-4 hover:text-ink">Choose</button>}
      </p>
      {choosing && (
        <div className="mt-4 flex flex-col gap-2">
          <label className={box}>
            <input type="checkbox" checked={analytics} onChange={(e) => setAnalytics(e.target.checked)} className="mt-0.5 size-4 accent-ink" />
            <span><b>Analytics</b> <span className="text-muted">— Google Analytics: which pages and products people view.</span></span>
          </label>
          <label className={box}>
            <input type="checkbox" checked={marketing} onChange={(e) => setMarketing(e.target.checked)} className="mt-0.5 size-4 accent-ink" />
            <span><b>Marketing</b> <span className="text-muted">— Meta Pixel: measuring and showing our ads.</span></span>
          </label>
        </div>
      )}
      <div className="mt-4 grid grid-cols-2 gap-2">
        <Button variant="outline" onClick={() => writeConsent({ analytics: false, marketing: false })}>Decline</Button>
        {choosing
          ? <Button onClick={() => writeConsent({ analytics, marketing })}>Save choices</Button>
          : <Button onClick={() => writeConsent({ analytics: true, marketing: true })}>Accept all</Button>}
      </div>
    </section>
  );
}
