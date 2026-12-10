"use client";
// The 4 steps of "Try it on me" (B9 stage 2). State lives in FitFinder so the header and footer can use it.
import { useEffect, useRef, useState, type ReactNode } from "react";
import type { FitChart } from "@/lib/fit/chart";
import { BUILDS, MEASURES, type Measure } from "@/lib/fit/config";
import { estimateBody, recommend, type Body } from "@/lib/fit/engine";
import { Button } from "@/components/ui/button";
import { AvatarFigure } from "./avatar-figure";
import type { Dict } from "./i18n";
import { LIMITS, MEASURE_LIMITS, saveProfile, type Profile } from "./profile";

export type Step = 1 | 2 | 3 | 4 | 5; // 5 = result
export type Run = { body: Body; estimated: Measure[] };

const IN = 2.54;
const round05 = (n: number) => Math.round(n * 2) / 2;
const show = (cm: number, unit: Profile["unit"]) => String(unit === "in" ? round05(cm / IN) : round05(cm));
const toCm = (raw: string, unit: Profile["unit"]) => {
  const n = Number(raw.trim().replace(",", "."));
  return raw.trim() && Number.isFinite(n) ? (unit === "in" ? n * IN : n) : NaN;
};

export function Flow(props: {
  t: Dict; chart: FitChart; step: Step; setStep: (s: Step) => void;
  profile: Profile; setProfile: (p: Profile) => void; run: Run | null; setRun: (r: Run) => void; onPick: (size: string) => void;
}) {
  const { t, step, setStep, profile, setProfile } = props;
  const estimate = estimateBody({ gender: profile.gender ?? "man", heightCm: profile.heightCm, weightKg: profile.weightKg, build: profile.build });
  const set = (p: Partial<Profile>) => setProfile({ ...profile, ...p });

  // Move focus to the new step's heading so screen readers hear where they are.
  const heading = useRef<HTMLHeadingElement>(null);
  const first = useRef(true);
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    heading.current?.focus();
  }, [step]);

  function generate(body: Body, measured: Profile["measured"]) {
    const next = { ...profile, measured };
    setProfile(next);
    saveProfile(next);
    props.setRun({ body, estimated: MEASURES.filter((m) => measured[m] == null) });
    setStep(5);
  }

  const title = step === 5 ? t.result.title : [t.base.title, t.body.title, t.build.title, t.measures.title][step - 1];
  return (
    <div className="flex flex-col gap-5">
      <Progress t={t} step={step} />
      <h3 ref={heading} tabIndex={-1} className="display text-3xl outline-none">{title}</h3>

      {step < 5 && (
        <div className={`flex justify-center bg-stone py-3 ${step <= 2 ? "h-56" : step === 3 ? "h-40" : "h-28"}`}>
          <AvatarFigure body={estimate} heightCm={profile.heightCm} label={t.preview} />
        </div>
      )}

      {step === 1 && (
        <div className="flex flex-col border-t border-line">
          {(["man", "woman"] as const).map((g) => (
            <button
              key={g} type="button" aria-pressed={profile.gender === g}
              onClick={() => { set({ gender: g }); setStep(2); }}
              className={`flex min-h-14 items-center justify-between border-b border-line px-1 text-left text-base ${profile.gender === g ? "font-semibold" : ""}`}
            >
              {t.base[g]} <span aria-hidden>→</span>
            </button>
          ))}
        </div>
      )}

      {step === 2 && (
        <>
          <NumberSlider label={t.body.height} unit={t.body.cm} value={profile.heightCm} limits={LIMITS.height} t={t} onChange={(heightCm) => set({ heightCm })} />
          <NumberSlider label={t.body.weight} unit={t.body.kg} value={profile.weightKg} limits={LIMITS.weight} t={t} onChange={(weightKg) => set({ weightKg })} />
          <Button onClick={() => setStep(3)}>{t.continue}</Button>
        </>
      )}

      {step === 3 && (
        <>
          <fieldset>
            <legend className="sr-only">{t.build.title}</legend>
            <div className="grid grid-cols-2 gap-2">
              {BUILDS.map((b) => (
                <label key={b} className="flex cursor-pointer flex-col gap-1 border border-line p-3 has-checked:border-ink has-checked:bg-ink has-checked:text-paper has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-ink">
                  <input type="radio" name="fit-build" value={b} checked={profile.build === b} onChange={() => set({ build: b })} className="sr-only" />
                  <span className="text-sm font-semibold">{t.build.options[b][0]}</span>
                  <span className="text-xs opacity-75">{t.build.options[b][1]}</span>
                </label>
              ))}
            </div>
          </fieldset>
          <Button onClick={() => setStep(4)}>{t.continue}</Button>
        </>
      )}

      {step === 4 && <Measurements t={t} profile={profile} set={set} estimate={estimate} onGenerate={generate} />}

      {step === 5 && props.run && <Result t={t} chart={props.chart} run={props.run} onChange={() => setStep(1)} onPick={props.onPick} />}
    </div>
  );
}

function Progress({ t, step }: { t: Dict; step: Step }) {
  return (
    <ol aria-label={t.progress} className="grid grid-cols-4 gap-1.5">
      {t.stepNames.map((name, i) => {
        const n = i + 1;
        const done = n < step;
        return (
          <li key={name} aria-current={n === step ? "step" : undefined} className="flex flex-col gap-1.5">
            <span className={`h-0.5 ${n <= step ? "bg-ink" : "bg-line"}`} />
            <span className={`flex items-center gap-1 text-[0.625rem] uppercase tracking-wider ${n === step ? "text-ink" : "text-muted"}`}>
              <span aria-hidden className={`grid size-4 shrink-0 place-items-center rounded-full border text-[0.5625rem] ${done ? "border-ink bg-ink text-paper" : n === step ? "border-ink" : "border-line"}`}>
                {done ? "✓" : n}
              </span>
              {/* On small screens only the current step is named; the numbers carry the rest. */}
              <span className={`truncate ${n === step ? "" : "max-sm:sr-only"}`}>{name}</span>
              {done && <span className="sr-only">({t.done})</span>}
            </span>
          </li>
        );
      })}
    </ol>
  );
}

/** Slider plus a typed value; the typed value is applied on blur or Enter, clamped to the limits. */
function NumberSlider({ label, unit, value, limits: [min, max], onChange, t }: {
  label: string; unit: string; value: number; limits: readonly [number, number]; onChange: (n: number) => void; t: Dict;
}) {
  const [draft, setDraft] = useState<string | null>(null);
  const [error, setError] = useState("");
  const id = `fit-${label}`.replace(/\W+/g, "-");
  const commit = () => {
    if (draft == null) return;
    const n = Math.round(Number(draft.replace(",", ".")));
    if (!draft.trim() || !Number.isFinite(n) || n < min || n > max) setError(t.invalid(min, max, unit));
    else { setError(""); onChange(n); }
    setDraft(null);
  };
  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center justify-between gap-3">
        <label htmlFor={`${id}-n`} className="eyebrow">{label}</label>
        <span className="flex items-center gap-1.5">
          <input
            id={`${id}-n`} inputMode="numeric" value={draft ?? String(value)} aria-invalid={!!error || undefined} aria-describedby={error ? `${id}-e` : undefined}
            onChange={(e) => setDraft(e.target.value)} onBlur={commit} onKeyDown={(e) => e.key === "Enter" && commit()}
            className="min-h-11 w-16 border border-line bg-paper px-2 text-right tabular-nums focus:border-ink focus:outline-none aria-invalid:border-accent"
          />
          <span className="text-sm text-muted">{unit}</span>
        </span>
      </div>
      <input
        type="range" min={min} max={max} step={1} value={value} aria-label={label} aria-valuetext={`${value} ${unit}`}
        onChange={(e) => { setError(""); setDraft(null); onChange(Number(e.target.value)); }}
        className="h-11 w-full accent-ink"
      />
      {error && <p id={`${id}-e`} className="text-sm text-accent">{error}</p>}
    </div>
  );
}

function Measurements({ t, profile, set, estimate, onGenerate }: {
  t: Dict; profile: Profile; set: (p: Partial<Profile>) => void; estimate: Body; onGenerate: (body: Body, measured: Profile["measured"]) => void;
}) {
  const unit = profile.unit;
  // Typed text per field; a field never typed in shows the saved value or the estimate.
  const [draft, setDraft] = useState<Partial<Record<Measure, string>>>({});
  const [errors, setErrors] = useState<Partial<Record<Measure, string>>>({});
  const value = (m: Measure) => draft[m] ?? show(profile.measured[m] ?? estimate[m], unit);

  function switchUnit(next: Profile["unit"]) {
    if (next === unit) return;
    setDraft({});
    setErrors({});
    set({ unit: next });
  }

  function withThem() {
    const measured: Profile["measured"] = { ...profile.measured };
    const bad: Partial<Record<Measure, string>> = {};
    for (const m of MEASURES) {
      if (draft[m] == null) continue;
      const cm = toCm(draft[m]!, unit);
      const [lo, hi] = MEASURE_LIMITS[m];
      if (!(cm >= lo && cm <= hi)) bad[m] = t.invalid(Number(show(lo, unit)), Number(show(hi, unit)), unit);
      // Re-typing the estimate unchanged does not count as a measurement.
      else if (show(cm, unit) !== show(estimate[m], unit) || profile.measured[m] != null) measured[m] = Math.round(cm * 10) / 10;
    }
    setErrors(bad);
    const firstBad = MEASURES.find((m) => bad[m]);
    if (firstBad) return document.getElementById(`fit-m-${firstBad}`)?.focus();
    onGenerate({ ...estimate, ...measured }, measured);
  }

  return (
    <>
      <p className="text-sm text-muted">{t.measures.optional}</p>
      <div role="group" aria-label={t.measures.unit} className="flex self-start border border-ink">
        {(["cm", "in"] as const).map((u) => (
          <button key={u} type="button" aria-pressed={unit === u} onClick={() => switchUnit(u)}
            className={`eyebrow min-h-10 px-4 ${unit === u ? "bg-ink text-paper" : ""}`}>{u}</button>
        ))}
      </div>
      <div className="flex flex-col gap-3">
        {MEASURES.map((m) => (
          <Row key={m} id={`fit-m-${m}`} label={t.measures.names[m]} hint={t.measures.hints[m]} error={errors[m]}>
            <input
              id={`fit-m-${m}`} inputMode="decimal" value={value(m)} aria-invalid={!!errors[m] || undefined}
              aria-describedby={`fit-m-${m}-d`} onChange={(e) => setDraft({ ...draft, [m]: e.target.value })}
              className="min-h-11 w-20 border border-line bg-paper px-2 text-right tabular-nums focus:border-ink focus:outline-none aria-invalid:border-accent"
            />
            <span className="w-5 text-sm text-muted">{unit}</span>
          </Row>
        ))}
      </div>
      <Button onClick={withThem}>{t.measures.generate}</Button>
      <div className="flex flex-col items-center gap-1 text-center">
        <button type="button" onClick={() => onGenerate(estimate, {})} className="text-sm underline underline-offset-4">{t.measures.skip}</button>
        <p className="text-xs text-muted">{t.measures.skipNote}</p>
      </div>
    </>
  );
}

function Row({ id, label, hint, error, children }: { id: string; label: string; hint: string; error?: string; children: ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-3 border-b border-line pb-3">
      <div className="min-w-0">
        <label htmlFor={id} className="text-sm font-semibold">{label}</label>
        <p id={`${id}-d`} className={`text-xs ${error ? "text-accent" : "text-muted"}`}>{error ?? hint}</p>
      </div>
      <span className="flex shrink-0 items-center gap-1.5">{children}</span>
    </div>
  );
}

// shortcut: interim result (stage 2) so the flow can be tried end to end; stage 3 replaces it with the avatar + per-size verdicts.
function Result({ t, chart, run, onChange, onPick }: { t: Dict; chart: FitChart; run: Run; onChange: () => void; onPick: (size: string) => void }) {
  const r = recommend({ body: run.body, estimated: run.estimated, chart });
  return (
    <div className="flex flex-col gap-4">
      <p className="text-2xl font-semibold">{r.recommended ? t.result.recommended(r.recommended) : t.result.none}</p>
      {r.recommended && <p className="text-sm text-muted">{t.result.confidence[r.confidence]}</p>}
      {r.recommended && (
        <form method="dialog">
          <Button type="submit" className="w-full" onClick={() => onPick(r.recommended!)}>{t.result.select(r.recommended)}</Button>
        </form>
      )}
      <button type="button" onClick={onChange} className="text-sm underline underline-offset-4">{t.result.change}</button>
    </div>
  );
}
