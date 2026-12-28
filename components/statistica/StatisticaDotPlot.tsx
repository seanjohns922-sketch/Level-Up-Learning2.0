"use client";

import { useRef, type KeyboardEvent, type PointerEvent } from "react";

type Stack = { label: string; count: number };

const W = 560, AXIS_Y = 236, DOT = 22;

/**
 * A dot plot (Statistica Levels 5-6): one dot for each data value, stacked above its place on the
 * number line, in the realm's cream-and-green chart style.
 *
 * - `stacks`: frequency data (value labels with how often each happened), drawn as stacks.
 * - `onStackTap`: the child taps a stack to pick it (the tallest one is the mode).
 * - `bracket`: a range bracket under the axis whose two ends the child drags (or moves with the arrow
 *   keys after tabbing to an end) from the lowest dot to the highest.
 * Only a new pick or a new bracket end re-renders.
 */
export function StatisticaDotPlot({ stacks, unitLabel, selected, onStackTap, bracket }: {
  stacks: Stack[];
  unitLabel?: string;
  selected?: number | null;
  onStackTap?: (index: number) => void;
  bracket?: { lo: number; hi: number; onChange: (lo: number, hi: number) => void };
}) {
  const svgRef = useRef<SVGSVGElement>(null);
  const drag = useRef<{ id: number; end: "lo" | "hi" } | null>(null);
  const n = stacks.length;
  const pad = 40;
  const step = (W - pad * 2) / Math.max(1, n - 1);
  const xOf = (i: number) => pad + i * step;
  const tallest = Math.max(1, ...stacks.map((s) => s.count));
  // Long number lines label every 2nd or 5th place so the numbers never crowd.
  const labelEvery = n > 20 ? 5 : n > 12 ? 2 : 1;
  const dotGap = Math.min(DOT, (AXIS_Y - 30) / tallest);
  const indexAt = (clientX: number) => {
    const box = svgRef.current?.getBoundingClientRect();
    if (!box || !box.width) return 0;
    const x = ((clientX - box.left) / box.width) * W;
    return Math.max(0, Math.min(n - 1, Math.round((x - pad) / step)));
  };
  const moveEnd = (end: "lo" | "hi", index: number) => {
    if (!bracket) return;
    const lo = end === "lo" ? Math.min(index, bracket.hi) : bracket.lo;
    const hi = end === "hi" ? Math.max(index, bracket.lo) : bracket.hi;
    if (lo !== bracket.lo || hi !== bracket.hi) bracket.onChange(lo, hi);
  };
  const onPointerDown = (event: PointerEvent<SVGSVGElement>) => {
    if (!bracket || drag.current || (event.pointerType === "mouse" && event.button !== 0)) return;
    const i = indexAt(event.clientX);
    // Past either end, that end moves; between them, the nearer one (so two ends on one spot can part).
    const end = i > bracket.hi ? "hi" : i < bracket.lo ? "lo" : Math.abs(i - bracket.lo) <= Math.abs(i - bracket.hi) ? "lo" : "hi";
    event.currentTarget.setPointerCapture(event.pointerId);
    drag.current = { id: event.pointerId, end };
    moveEnd(end, i);
  };
  const onPointerMove = (event: PointerEvent<SVGSVGElement>) => {
    const d = drag.current;
    if (!d || d.id !== event.pointerId || !bracket) return;
    const i = indexAt(event.clientX);
    // Two ends on one spot: whichever way the finger goes, that end follows.
    if (bracket.lo === bracket.hi) d.end = i > bracket.hi ? "hi" : i < bracket.lo ? "lo" : d.end;
    moveEnd(d.end, i);
  };
  const onPointerEnd = (event: PointerEvent<SVGSVGElement>) => { if (drag.current?.id === event.pointerId) drag.current = null; };
  const endKeys = (end: "lo" | "hi") => (event: KeyboardEvent<SVGGElement>) => {
    if (!bracket) return;
    const delta = event.key === "ArrowRight" ? 1 : event.key === "ArrowLeft" ? -1 : 0;
    if (!delta) return;
    event.preventDefault();
    moveEnd(end, Math.max(0, Math.min(n - 1, (end === "lo" ? bracket.lo : bracket.hi) + delta)));
  };
  const height = bracket ? 330 : 270;
  return (
    <div className="mx-auto w-full max-w-2xl rounded-2xl border border-[#c7e2b4] bg-white p-3" data-dot-plot>
      <svg ref={svgRef} viewBox={`0 0 ${W} ${height}`} width="100%" role="img" aria-label={`Dot plot: ${stacks.map((s) => `${s.count} at ${s.label}`).join(", ")}`}
        className={bracket ? "touch-none select-none" : undefined}
        onPointerDown={onPointerDown} onPointerMove={onPointerMove} onPointerUp={onPointerEnd} onPointerCancel={onPointerEnd}>
        <line x1={pad - 20} x2={W - pad + 20} y1={AXIS_Y} y2={AXIS_Y} stroke="#244531" strokeWidth={2.5} strokeLinecap="round" />
        {stacks.map((stack, i) => (
          <g key={stack.label}>
            <line x1={xOf(i)} x2={xOf(i)} y1={AXIS_Y - 4} y2={AXIS_Y + 6} stroke="#244531" strokeWidth={2} />
            {Number(stack.label) % labelEvery === 0 || Number.isNaN(Number(stack.label)) ? <text x={xOf(i)} y={AXIS_Y + 24} textAnchor="middle" fontSize={16} fontWeight={800} fill="#244531">{stack.label}</text> : null}
            {Array.from({ length: stack.count }, (_, k) => (
              <circle key={k} cx={xOf(i)} cy={AXIS_Y - 14 - k * dotGap} r={Math.min(9, dotGap / 2 - 1)} fill={selected === i ? "#c74f4b" : "#2f855a"} />
            ))}
            {onStackTap ? (
              <rect x={xOf(i) - step / 2} y={10} width={step} height={AXIS_Y + 30} fill="transparent" role="button" tabIndex={0}
                aria-label={`The stack at ${stack.label}${selected === i ? ", picked" : ""}`} aria-pressed={selected === i} className="cursor-pointer outline-none focus-visible:fill-[#f2bc45]/20"
                onClick={() => onStackTap(i)} onKeyDown={(event) => { if (event.key === "Enter" || event.key === " ") { event.preventDefault(); onStackTap(i); } }} />
            ) : null}
          </g>
        ))}
        {unitLabel ? <text x={W / 2} y={AXIS_Y + 44} textAnchor="middle" fontSize={13} fontWeight={700} fill="#496253">{unitLabel}</text> : null}
        {bracket ? (
          <g data-range-bracket={`${stacks[bracket.lo]?.label}-${stacks[bracket.hi]?.label}`}>
            <path d={`M ${xOf(bracket.lo)} ${AXIS_Y + 52} v 12 H ${xOf(bracket.hi)} v -12`} fill="none" stroke="#c74f4b" strokeWidth={3} strokeLinejoin="round" />
            {(["lo", "hi"] as const).map((end) => (
              <g key={end} role="slider" tabIndex={0} aria-label={`Range bracket, ${end === "lo" ? "low" : "high"} end`} aria-valuenow={Number(stacks[bracket[end]]?.label)}
                className="cursor-ew-resize outline-none" onKeyDown={endKeys(end)}>
                <circle cx={xOf(bracket[end])} cy={AXIS_Y + 64} r={11} fill="#f97316" stroke="#9a3412" strokeWidth={2} />
              </g>
            ))}
          </g>
        ) : null}
      </svg>
    </div>
  );
}
