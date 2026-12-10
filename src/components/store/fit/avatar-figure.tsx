// Live preview while answering: a neutral grey mannequin drawn from the estimated body (cm in, SVG units = cm).
// shortcut: a flat silhouette, not a render; the result screen uses the AvatarRenderer (stage 3).
import type { Body } from "@/lib/fit/engine";

const MAX_H = 225; // viewBox height: the tallest allowed avatar (220 cm) plus margin, so height differences show

export function AvatarFigure({ body, heightCm, label, className = "" }: { body: Body; heightCm: number; label: string; className?: string }) {
  const H = heightCm;
  const top = MAX_H - 2 - H;
  const y = (f: number) => top + f * H;
  // Circumference -> front width: roughly a rounded rectangle seen from the front.
  const sw = body.shoulders / 2, cw = body.chest / 6.4, ww = body.waist / 6.6, hw = body.hips / 6.2;
  const crotch = MAX_H - 2 - body.legLength;
  const head = 0.12 * H;
  const torso = [
    [-sw, y(0.19)], [-cw, y(0.29)], [-ww, y(0.4)], [-hw, y(0.49)], [-hw * 0.9, crotch],
    [hw * 0.9, crotch], [hw, y(0.49)], [ww, y(0.4)], [cw, y(0.29)], [sw, y(0.19)],
  ];
  // Arms hang clear of the torso and legs are split, so build changes read at a glance.
  const arm = (s: 1 | -1) => `M${s * (sw - 0.5)},${y(0.19)} L${s * (sw + 4)},${y(0.2)} L${s * (hw + 7.5)},${y(0.47)} L${s * (hw + 3.5)},${y(0.475)} L${s * (cw + 1.5)},${y(0.28)} Z`;
  const leg = (s: 1 | -1) => `M${s * 1.2},${crotch} L${s * hw * 0.95},${y(0.5)} L${s * hw * 0.6},${MAX_H - 2} L${s * 2.6},${MAX_H - 2} Z`;

  return (
    <svg viewBox={`-45 0 90 ${MAX_H}`} role="img" aria-label={label} className={`h-full w-auto ${className}`}>
      <g fill="#b9b9b6" stroke="#b9b9b6" strokeWidth="1" strokeLinejoin="round" className="transition-all duration-300">
        <ellipse cx="0" cy={top + head / 2} rx={head * 0.36} ry={head / 2} />
        <rect x={-2.6} y={top + head - 1} width={5.2} height={0.08 * H} />
        <path d={`M${torso.map(([a, b]) => `${a},${b}`).join(" L")} Z`} />
        <path d={arm(1)} />
        <path d={arm(-1)} />
        <path d={leg(1)} />
        <path d={leg(-1)} />
      </g>
    </svg>
  );
}
