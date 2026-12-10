"use client";

import { useEffect, useRef, useState, type MouseEvent, type PointerEvent, type ReactNode } from "react";

// Native <dialog>: focus trap, Esc to close and inert background come from the browser. Animation lives in globals.css (.sheet).
export function Sheet({
  title,
  side = "right",
  trigger,
  triggerLabel,
  triggerClassName = "",
  openOn,
  header,
  footer,
  onOpen,
  onClose,
  children,
}: {
  title: string;
  /** bottom: a bottom sheet with a drag handle on small screens, a centred dialog from lg; page scroll is locked while open. */
  side?: "left" | "right" | "center" | "bottom";
  trigger: ReactNode;
  triggerLabel?: string;
  triggerClassName?: string;
  /** Window event name that opens the sheet from elsewhere (e.g. add to bag). A string `detail` is announced inside the open sheet. */
  openOn?: string;
  /** Replaces the title row. A `<form method="dialog">` button inside closes the sheet. */
  header?: ReactNode;
  footer?: ReactNode;
  onOpen?: () => void;
  onClose?: () => void;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const close = () => ref.current?.close();
  // showModal() makes the page inert, so a status message outside the sheet would not be read out.
  const [note, setNote] = useState("");

  useEffect(() => {
    if (!openOn) return;
    const open = (e: Event) => {
      const d = (e as CustomEvent).detail;
      setNote(typeof d === "string" ? d : "");
      if (!ref.current?.open) show();
    };
    window.addEventListener(openOn, open);
    return () => window.removeEventListener(openOn, open);
  }, [openOn]); // eslint-disable-line react-hooks/exhaustive-deps -- show() only reads the latest onOpen

  function show() {
    ref.current?.showModal();
    onOpen?.();
  }

  // Bottom sheet: drag the handle down past 100 px to close.
  const drag = useRef<number | null>(null);
  const move = (e: PointerEvent) => {
    if (drag.current == null || !ref.current) return;
    ref.current.style.transition = "none";
    ref.current.style.translate = `0 ${Math.max(0, e.clientY - drag.current)}px`;
  };
  const release = (e: PointerEvent) => {
    if (drag.current == null || !ref.current) return;
    const far = e.clientY - drag.current > 100;
    drag.current = null;
    ref.current.style.transition = ref.current.style.translate = "";
    if (far) close();
  };

  // Close on backdrop click and on any link click inside (navigation).
  const onClick = (e: MouseEvent<HTMLDialogElement>) => {
    if (e.target === ref.current || (e.target as HTMLElement).closest("a")) close();
  };

  const position =
    side === "bottom"
      ? "mx-0 mb-0 mt-auto h-[85dvh] max-h-none w-full max-w-none lg:m-auto lg:h-auto lg:max-h-[90dvh] lg:w-[min(100%-2rem,46rem)]"
      : side === "center"
      ? "m-auto w-[min(100%-2rem,32rem)] max-h-[85dvh]"
      : `my-0 h-dvh max-h-none w-[min(100%,26rem)] ${side === "left" ? "mr-auto ml-0" : "ml-auto mr-0"}`;

  return (
    <>
      <button type="button" aria-label={triggerLabel} aria-haspopup="dialog" className={triggerClassName} onClick={show}>
        {trigger}
      </button>
      <dialog ref={ref} data-side={side} aria-label={title} onClick={onClick} onClose={() => { setNote(""); onClose?.(); }} className={`sheet bg-paper p-0 text-ink ${position}`}>
        <div className="flex h-full max-h-[inherit] flex-col">
          {side === "bottom" && (
            <div
              aria-hidden
              className="flex shrink-0 cursor-grab touch-none justify-center pt-2.5 pb-1 lg:hidden"
              onPointerDown={(e) => { drag.current = e.clientY; e.currentTarget.setPointerCapture(e.pointerId); }}
              onPointerMove={move}
              onPointerUp={release}
              onPointerCancel={release}
            >
              <span className="h-1 w-10 rounded-full bg-line" />
            </div>
          )}
          {header ?? (
            <div className="flex items-center justify-between border-b border-line px-6 py-4">
              <h2 className="eyebrow">{title}</h2>
              <button type="button" onClick={close} className="eyebrow -mr-2 p-2" aria-label="Close">
                Close ✕
              </button>
            </div>
          )}
          <div className="flex-1 overflow-y-auto p-6">
            {openOn && <p role="status" className="mb-4 text-sm empty:hidden">{note}</p>}
            {children}
          </div>
          {footer}
        </div>
      </dialog>
    </>
  );
}
