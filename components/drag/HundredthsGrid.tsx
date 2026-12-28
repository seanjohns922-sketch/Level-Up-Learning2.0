"use client";

import { useRef, type KeyboardEvent, type PointerEvent } from "react";

const CELL = 26;
const GAP = 2;
const SIZE = 10 * CELL + 9 * GAP;

/**
 * Shade the hundredths grid (Levels 4-6 decimals and percentages, Statistica survey shares): 100
 * squares that fill a column (a tenth) at a time, top to bottom, left to right. Drag across the grid
 * (or tap a square) and it shades up to that square; arrow keys add or take one square (Shift for a
 * whole column). Only a new count re-renders, so a drag stays light on old iPads.
 */
export function HundredthsGrid({ shaded, onChange, label, tone = "#14b8a6", locked = false }: {
  /** How many of the 100 squares are shaded. */
  shaded: number;
  onChange: (shaded: number) => void;
  /** What the grid is for, read by screen readers. */
  label: string;
  tone?: string;
  locked?: boolean;
}) {
  const svgRef = useRef<SVGSVGElement>(null);
  const drag = useRef<number | null>(null);
  const countAt = (event: { clientX: number; clientY: number }) => {
    const box = svgRef.current?.getBoundingClientRect();
    if (!box || !box.width) return shaded;
    const x = ((event.clientX - box.left) / box.width) * SIZE, y = ((event.clientY - box.top) / box.height) * SIZE;
    const col = Math.max(0, Math.min(9, Math.floor(x / (CELL + GAP))));
    const row = Math.max(0, Math.min(9, Math.floor(y / (CELL + GAP))));
    return col * 10 + row + 1;
  };
  const set = (next: number) => { if (!locked && next !== shaded) onChange(Math.max(0, Math.min(100, next))); };
  const onPointerDown = (event: PointerEvent<SVGSVGElement>) => {
    if (locked || drag.current !== null || (event.pointerType === "mouse" && event.button !== 0)) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    drag.current = event.pointerId;
    // A tap on the last shaded square takes it off, so a grid can be emptied by tapping.
    const at = countAt(event);
    set(at === shaded ? at - 1 : at);
  };
  const onPointerMove = (event: PointerEvent<SVGSVGElement>) => { if (drag.current === event.pointerId) set(countAt(event)); };
  const onPointerEnd = (event: PointerEvent<SVGSVGElement>) => { if (drag.current === event.pointerId) drag.current = null; };
  const onKeyDown = (event: KeyboardEvent<SVGSVGElement>) => {
    const step = event.shiftKey ? 10 : 1;
    const delta = event.key === "ArrowUp" || event.key === "ArrowRight" ? step : event.key === "ArrowDown" || event.key === "ArrowLeft" ? -step : 0;
    if (!delta) return;
    event.preventDefault();
    set(shaded + delta);
  };
  return (
    <svg ref={svgRef} viewBox={`0 0 ${SIZE} ${SIZE}`} width="100%" style={{ maxWidth: 300 }} role="slider" tabIndex={locked ? -1 : 0}
      aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={shaded} aria-valuetext={`${shaded} of 100 squares shaded`}
      data-hundredths-grid={shaded} className={`touch-none select-none rounded-lg outline-none focus-visible:ring-4 focus-visible:ring-[#2dd4bf]/40 ${locked ? "" : "cursor-pointer"}`}
      onPointerDown={onPointerDown} onPointerMove={onPointerMove} onPointerUp={onPointerEnd} onPointerCancel={onPointerEnd} onKeyDown={onKeyDown}>
      {Array.from({ length: 100 }, (_, i) => {
        const col = Math.floor(i / 10), row = i % 10;
        const on = i < shaded;
        return <rect key={i} x={col * (CELL + GAP)} y={row * (CELL + GAP)} width={CELL} height={CELL} rx={3} fill={on ? tone : "#ffffff"} stroke={on ? tone : "#cbd5d1"} strokeWidth={1} />;
      })}
    </svg>
  );
}
