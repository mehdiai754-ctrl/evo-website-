"use client";

import { useRef, type MouseEvent, type ReactNode } from "react";

// Native <dialog>: focus trap, Esc to close and inert background come from the browser. Animation lives in globals.css (.sheet).
export function Sheet({
  title,
  side = "right",
  trigger,
  triggerLabel,
  triggerClassName = "",
  children,
}: {
  title: string;
  side?: "left" | "right" | "center";
  trigger: ReactNode;
  triggerLabel?: string;
  triggerClassName?: string;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const close = () => ref.current?.close();

  // Close on backdrop click and on any link click inside (navigation).
  const onClick = (e: MouseEvent<HTMLDialogElement>) => {
    if (e.target === ref.current || (e.target as HTMLElement).closest("a")) close();
  };

  const position =
    side === "center"
      ? "m-auto w-[min(100%-2rem,32rem)] max-h-[85dvh]"
      : `my-0 h-dvh max-h-none w-[min(100%,26rem)] ${side === "left" ? "mr-auto ml-0" : "ml-auto mr-0"}`;

  return (
    <>
      <button type="button" aria-label={triggerLabel} aria-haspopup="dialog" className={triggerClassName} onClick={() => ref.current?.showModal()}>
        {trigger}
      </button>
      <dialog ref={ref} data-side={side} aria-label={title} onClick={onClick} className={`sheet bg-paper p-0 text-ink ${position}`}>
        <div className="flex h-full flex-col">
          <div className="flex items-center justify-between border-b border-line px-6 py-4">
            <h2 className="eyebrow">{title}</h2>
            <button type="button" onClick={close} className="eyebrow -mr-2 p-2" aria-label="Close">
              Close ✕
            </button>
          </div>
          <div className="flex-1 overflow-y-auto p-6">{children}</div>
        </div>
      </dialog>
    </>
  );
}
