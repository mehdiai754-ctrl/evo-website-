// Pure motion math for LookbookCarousel (kept apart so it can be unit-tested without React).

export type Slots = { from: number; x: number[]; w: number[] };

/** Editable slot table. x = card centre, w = card width, both in % of section width; entry 0 is offset `from`. */
export const SLOTS: { desktop: Slots; mobile: Slots } = {
  //        offset: -2  -1   0   +1  +2   +3   +4
  desktop: { from: -2, x: [12, 19, 44, 74, 88, 103, 115], w: [0, 10, 34, 8, 14, 11, 9] },
  //        offset: -2  -1   0   +1  +2 (off screen)
  mobile: { from: -2, x: [8, 8, 50, 92, 115], w: [0, 18, 68, 18, 18] },
};

/** Card offset from the active card, wrapped into [from, n + from). */
export function offsetOf(i: number, progress: number, n: number, from: number) {
  return ((((i - progress - from) % n) + n) % n) + from;
}

/** Linear interpolation between the two neighbouring slots; offsets past the table clamp to its ends. */
export function slotAt(s: Slots, offset: number) {
  const pos = Math.min(Math.max(offset - s.from, 0), s.x.length - 1);
  const i = Math.min(Math.floor(pos), s.x.length - 2);
  const t = pos - i;
  return { x: s.x[i] + (s.x[i + 1] - s.x[i]) * t, w: s.w[i] + (s.w[i + 1] - s.w[i]) * t };
}

/** cubic-bezier(0.65, 0, 0.35, 1), solved by bisection. */
export function ease(t: number) {
  const b = (u: number, p1: number, p2: number) => 3 * p1 * u * (1 - u) ** 2 + 3 * p2 * u * u * (1 - u) + u ** 3;
  let lo = 0, hi = 1, u = t;
  for (let k = 0; k < 24; k++) {
    u = (lo + hi) / 2;
    if (b(u, 0.65, 0.35) < t) lo = u; else hi = u;
  }
  return b(u, 0, 1);
}
