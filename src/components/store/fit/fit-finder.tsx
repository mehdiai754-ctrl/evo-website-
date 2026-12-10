"use client";
// "Find my size" entry + dialog shell (B9). The steps load on first open, so the product page only carries this file.
import dynamic from "next/dynamic";
import { useState } from "react";
import type { FitChart } from "@/lib/fit/chart";
import { Sheet } from "@/components/ui/sheet";
import { buttonClass } from "@/components/ui/button";
import { t } from "./i18n";
import { DEFAULT_PROFILE, deleteProfile, loadProfile, type Profile } from "./profile";
import type { Run, Step } from "./flow";

const Flow = dynamic(() => import("./flow").then((m) => m.Flow), {
  ssr: false,
  loading: () => <p className="text-sm text-muted">…</p>,
});

export function FitFinder({ chart, onPick }: { chart: FitChart; onPick: (size: string) => void }) {
  const [opened, setOpened] = useState(false);
  const [step, setStep] = useState<Step>(1);
  const [profile, setProfile] = useState<Profile>(DEFAULT_PROFILE);
  const [run, setRun] = useState<Run | null>(null);
  const [note, setNote] = useState("");

  function open() {
    const p = loadProfile();
    setProfile(p);
    setStep(p.gender ? 2 : 1); // a returning shopper starts at their numbers
    setRun(null);
    setNote("");
    setOpened(true);
  }
  function forget() {
    deleteProfile();
    setProfile(DEFAULT_PROFILE);
    setRun(null);
    setStep(1);
    setNote(t.deleted);
  }

  const header = (
    <div className="grid shrink-0 grid-cols-[1fr_auto_1fr] items-center border-b border-line px-3 py-2">
      <button
        type="button" onClick={() => setStep((s) => (s > 1 ? ((s - 1) as Step) : s))}
        className={`eyebrow justify-self-start p-2 ${step === 1 ? "invisible" : ""}`}
      >
        ← {t.back}
      </button>
      <h2 className="eyebrow">{t.title}</h2>
      <form method="dialog" className="justify-self-end">
        <button className="eyebrow p-2" aria-label={t.close}>✕</button>
      </form>
    </div>
  );

  const footer = (
    <div className="flex shrink-0 flex-wrap items-center gap-x-3 gap-y-1 border-t border-line px-6 py-3 text-xs text-muted">
      <svg viewBox="0 0 16 16" aria-hidden className="size-3.5 shrink-0 fill-current"><path d="M4 7V5a4 4 0 1 1 8 0v2h1v8H3V7h1Zm2 0h4V5a2 2 0 1 0-4 0v2Z" /></svg>
      <p className="flex-1">{t.privacy}</p>
      <button type="button" onClick={forget} className="underline underline-offset-4 hover:text-ink">{t.deleteData}</button>
      <p role="status" className="w-full text-ink empty:hidden">{note}</p>
    </div>
  );

  return (
    <div className="flex flex-col gap-2">
      <Sheet
        title={t.title} side="bottom" header={header} footer={footer} onOpen={open}
        trigger={t.entry} triggerClassName={buttonClass("outline", "w-full")}
      >
        {opened && <Flow t={t} chart={chart} step={step} setStep={setStep} profile={profile} setProfile={setProfile} run={run} setRun={setRun} onPick={onPick} />}
      </Sheet>
      <p className="text-xs text-muted">{t.entryNote}</p>
    </div>
  );
}
