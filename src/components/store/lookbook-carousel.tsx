"use client";
// One float `progress` drives every card through an irregular slot table (src/lib/carousel.ts).
// All per-frame work writes transforms to refs: no React re-render while animating.
import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { ease, offsetOf, SLOTS, slotAt } from "@/lib/carousel";

const STEP_MS = 500;
const HOLD_MS = 450;
const MIN_CARDS = 7;

export function LookbookCarousel({
  images, links, label = "Lookbook",
}: { images: string[]; links?: { href: string; label: string }[]; label?: string }) {
  const rootRef = useRef<HTMLElement>(null);
  const cardRefs = useRef<(HTMLDivElement | null)[]>([]);
  // Duplicate whole sets so a wrapping card is never on screen while it jumps.
  const count = images.length && Math.max(1, Math.ceil(MIN_CARDS / images.length)) * images.length;
  // Images are rendered only once the carousel nears the viewport, so they never compete with the hero on load
  // (native lazy loading starts them up to 2500 px early).
  const [near, setNear] = useState(false);

  useEffect(() => {
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { setNear(true); io.disconnect(); } }, { rootMargin: "300px 0px" });
    io.observe(rootRef.current!);
    return () => io.disconnect();
  }, []);

  useEffect(() => {
    const root = rootRef.current;
    const els = cardRefs.current.slice(0, count);
    const n = els.length;
    if (!root || !n) return;
    const desktop = matchMedia("(min-width: 768px)");
    const reduced = matchMedia("(prefers-reduced-motion: reduce)");

    let width = root.clientWidth;
    let progress = 0;
    let last = NaN;
    let anim: { from: number; to: number; start: number } | null = null;
    let holdUntil = performance.now() + HOLD_MS;
    let drag: { x0: number; p0: number; id: number; moved: boolean } | null = null;
    let suppressClick = false;
    let wheeling = false;
    let wheelTimer = 0;
    let focused = false;
    let raf = 0;

    const slots = () => (desktop.matches ? SLOTS.desktop : SLOTS.mobile);
    const stepPx = () => {
      const s = slots(), a = -s.from;
      return ((s.x[a + 1] - s.x[a]) / 100) * width;
    };
    const render = () => {
      const s = slots(), active = s.w[-s.from], base = (active / 100) * width;
      els.forEach((el, i) => {
        if (!el) return;
        const { x, w } = slotAt(s, offsetOf(i, progress, n, s.from));
        el.style.visibility = w > 0.05 ? "visible" : "hidden";
        el.style.transform = `translate3d(${(x / 100) * width - base / 2}px,-50%,0) scale(${w / active})`;
      });
      last = progress;
    };
    const animateTo = (to: number, now = performance.now()) => { anim = { from: progress, to, start: now }; };
    const target = () => Math.round(anim ? anim.to : progress);

    const frame = (now: number) => {
      if (anim) {
        const t = Math.min((now - anim.start) / STEP_MS, 1);
        progress = anim.from + (anim.to - anim.from) * ease(t);
        if (t === 1) { anim = null; holdUntil = now + HOLD_MS; }
      } else if (!drag && !wheeling && !focused && !reduced.matches && now >= holdUntil) {
        animateTo(Math.round(progress) + 1, now);
      }
      if (progress !== last) render();
      raf = requestAnimationFrame(frame);
    };

    const onDown = (e: PointerEvent) => {
      if (e.button !== 0) return;
      suppressClick = false;
      drag = { x0: e.clientX, p0: progress, id: e.pointerId, moved: false };
      anim = null;
    };
    const onMove = (e: PointerEvent) => {
      if (!drag || e.pointerId !== drag.id) return;
      const dx = e.clientX - drag.x0;
      if (!drag.moved && Math.abs(dx) > 6) { drag.moved = true; root.setPointerCapture(e.pointerId); }
      if (drag.moved) progress = drag.p0 - dx / stepPx();
    };
    const onUp = () => {
      if (!drag) return;
      suppressClick = drag.moved;
      drag = null;
      animateTo(Math.round(progress));
    };
    const onClick = (e: MouseEvent) => {
      if (suppressClick) { e.preventDefault(); e.stopPropagation(); suppressClick = false; }
    };
    const onWheel = (e: WheelEvent) => {
      if (Math.abs(e.deltaX) <= Math.abs(e.deltaY)) return; // vertical scroll stays with the page
      e.preventDefault();
      anim = null;
      wheeling = true;
      progress += e.deltaX / stepPx();
      clearTimeout(wheelTimer);
      wheelTimer = window.setTimeout(() => { wheeling = false; animateTo(Math.round(progress)); }, 150);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
      e.preventDefault();
      animateTo(target() + (e.key === "ArrowRight" ? 1 : -1));
    };
    const onFocusIn = (e: FocusEvent) => {
      focused = true;
      const i = els.findIndex((el) => el?.contains(e.target as Node));
      // Keyboard focus brings its card to the active slot by the shortest way round.
      if (i < 0 || drag || !(e.target as Element).matches(":focus-visible")) return;
      const base = target();
      let d = (((i - base) % n) + n) % n;
      if (d > n / 2) d -= n;
      animateTo(base + d);
    };
    const onFocusOut = (e: FocusEvent) => { focused = root.contains(e.relatedTarget as Node); };

    const ro = new ResizeObserver(() => { width = root.clientWidth; render(); });
    const io = new IntersectionObserver(([entry]) => {
      cancelAnimationFrame(raf);
      if (entry.isIntersecting) { holdUntil = performance.now() + HOLD_MS; raf = requestAnimationFrame(frame); }
    });
    render();
    ro.observe(root);
    io.observe(root);
    root.addEventListener("pointerdown", onDown);
    root.addEventListener("pointermove", onMove);
    root.addEventListener("pointerup", onUp);
    root.addEventListener("pointercancel", onUp);
    root.addEventListener("click", onClick, true);
    root.addEventListener("wheel", onWheel, { passive: false });
    root.addEventListener("keydown", onKey);
    root.addEventListener("focusin", onFocusIn);
    root.addEventListener("focusout", onFocusOut);
    return () => {
      cancelAnimationFrame(raf);
      clearTimeout(wheelTimer);
      ro.disconnect();
      io.disconnect();
      root.removeEventListener("pointerdown", onDown);
      root.removeEventListener("pointermove", onMove);
      root.removeEventListener("pointerup", onUp);
      root.removeEventListener("pointercancel", onUp);
      root.removeEventListener("click", onClick, true);
      root.removeEventListener("wheel", onWheel);
      root.removeEventListener("keydown", onKey);
      root.removeEventListener("focusin", onFocusIn);
      root.removeEventListener("focusout", onFocusOut);
    };
  }, [count]);

  return (
    <section
      ref={rootRef}
      aria-roledescription="carousel"
      aria-label={label}
      className="relative aspect-[4/5] w-full touch-pan-y overflow-hidden bg-paper select-none md:aspect-video"
    >
      {Array.from({ length: count }, (_, i) => {
        const k = i % images.length;
        const link = links?.[k];
        const dup = i >= images.length;
        const img = near && (
          <Image src={images[k]} alt="" fill draggable={false} sizes="(min-width: 768px) 34vw, 68vw" className="object-cover" />
        );
        return (
          <div
            key={i}
            ref={(el) => { cardRefs.current[i] = el; }}
            aria-hidden={dup || undefined}
            className="invisible absolute top-1/2 left-0 aspect-[5/7] w-[68%] will-change-transform md:w-[34%]"
          >
            {link ? (
              <Link href={link.href} aria-label={link.label} draggable={false} tabIndex={dup ? -1 : undefined} className="block size-full">
                {img}
              </Link>
            ) : img}
          </div>
        );
      })}
    </section>
  );
}
