"use client";
import { useEffect, useState } from "react";

const UNITS = [["Days", 86_400_000], ["Hours", 3_600_000], ["Minutes", 60_000], ["Seconds", 1000]] as const;

/** Ticks on the client only (the page shell is cached), and hides itself once the end time has passed. */
export function Countdown({ endsAt }: { endsAt: string }) {
  const [left, setLeft] = useState<number | null>(null);
  useEffect(() => {
    const end = Date.parse(endsAt);
    const tick = () => setLeft(Math.max(0, end - Date.now()));
    const id = setInterval(tick, 1000);
    const first = setTimeout(tick, 0);
    return () => { clearInterval(id); clearTimeout(first); };
  }, [endsAt]);
  if (!left) return null;
  return (
    <div role="timer" className="flex gap-4 lg:gap-8">
      {UNITS.map(([label, ms], i) => (
        <div key={label} className="flex flex-col items-center">
          <span className="display text-5xl tabular-nums lg:text-7xl">
            {String(Math.floor((i ? left % UNITS[i - 1][1] : left) / ms)).padStart(2, "0")}
          </span>
          <span className="eyebrow mt-1 text-paper/70">{label}</span>
        </div>
      ))}
    </div>
  );
}
