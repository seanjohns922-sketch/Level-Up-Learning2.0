"use client";

import { useRef, type KeyboardEvent, type PointerEvent } from "react";

const CELL = 34;
const PAD = 10;

/**
 * Drag the rectangle (Levels 5-6 area on a grid): a rectangle of squares grows from the top-left
 * corner as the child drags its orange corner across the grid; it clicks onto whole squares and
 * the rows × columns readout follows. A tap on a square puts the corner there; arrow keys move the
 * corner one square. The dashed outline is the space it has to cover. Only a new size re-renders.
 */
const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

export function DragRectangle({ cols, rows, room, target, onResize, maxHeight, readoutBeside = false }: {
  /** The rectangle now. */
  cols: number;
  rows: number;
  /** The grid the rectangle can grow across. */
  room: { cols: number; rows: number };
  /** The space to cover, drawn dashed. */
  target: { cols: number; rows: number };
  onResize: (cols: number, rows: number) => void;
  /** Never draw the grid taller than this (px); its width shrinks with it, so the squares stay square. */
  maxHeight?: number;
  /** Put the rows × columns readout beside the grid instead of under it, so the task is shorter. */
  readoutBeside?: boolean;
}) {
  const svgRef = useRef<SVGSVGElement>(null);
  const drag = useRef<number | null>(null);
  const w = PAD * 2 + room.cols * CELL;
  const h = PAD * 2 + room.rows * CELL;
  const cellAt = (event: { clientX: number; clientY: number }) => {
    const box = svgRef.current?.getBoundingClientRect();
    if (!box || !box.width) return null;
    const x = ((event.clientX - box.left) / box.width) * w - PAD;
    const y = ((event.clientY - box.top) / box.height) * h - PAD;
    return { cols: Math.max(1, Math.min(room.cols, Math.ceil(x / CELL))), rows: Math.max(1, Math.min(room.rows, Math.ceil(y / CELL))) };
  };
  const resizeTo = (next: { cols: number; rows: number } | null) => {
    if (next && (next.cols !== cols || next.rows !== rows)) onResize(next.cols, next.rows);
  };
  const onPointerDown = (event: PointerEvent<SVGSVGElement>) => {
    if (drag.current !== null || (event.pointerType === "mouse" && event.button !== 0)) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    drag.current = event.pointerId;
    resizeTo(cellAt(event));
  };
  const onPointerMove = (event: PointerEvent<SVGSVGElement>) => { if (drag.current === event.pointerId) resizeTo(cellAt(event)); };
  const onPointerEnd = (event: PointerEvent<SVGSVGElement>) => { if (drag.current === event.pointerId) drag.current = null; };
  const onKeyDown = (event: KeyboardEvent<SVGSVGElement>) => {
    const moves: Record<string, [number, number]> = { ArrowRight: [1, 0], ArrowLeft: [-1, 0], ArrowDown: [0, 1], ArrowUp: [0, -1] };
    const move = moves[event.key];
    if (!move) return;
    event.preventDefault();
    resizeTo({ cols: Math.max(1, Math.min(room.cols, cols + move[0])), rows: Math.max(1, Math.min(room.rows, rows + move[1])) });
  };
  const fits = cols === target.cols && rows === target.rows;
  const maxWidth = Math.min(w * 1.25, 440, maxHeight === undefined ? Infinity : (maxHeight * w) / h);
  return (
    <div className={readoutBeside ? "flex items-center justify-center gap-4" : "flex flex-col items-center gap-2"}>
      <svg ref={svgRef} viewBox={`0 0 ${w} ${h}`} width="100%" style={{ maxWidth }}
        role="slider" tabIndex={0} aria-label={`Rectangle, ${plural(rows, "row")} by ${plural(cols, "column")}. Drag its orange corner, or use the arrow keys, to cover the dashed outline`}
        aria-valuenow={rows * cols} aria-valuetext={`${plural(rows, "row")} by ${plural(cols, "column")}`} data-drag-rectangle={`${cols}x${rows}`}
        className="cursor-nwse-resize touch-none select-none rounded-xl outline-none focus-visible:ring-4 focus-visible:ring-[rgba(214,184,108,0.55)]"
        onPointerDown={onPointerDown} onPointerMove={onPointerMove} onPointerUp={onPointerEnd} onPointerCancel={onPointerEnd} onKeyDown={onKeyDown}>
        {Array.from({ length: room.rows }, (_, r) => Array.from({ length: room.cols }, (_, c) => (
          <rect key={`g${c}-${r}`} x={PAD + c * CELL} y={PAD + r * CELL} width={CELL} height={CELL} fill="#fffdf7" stroke="#eadfc4" strokeWidth={1} />
        )))}
        <rect x={PAD} y={PAD} width={cols * CELL} height={rows * CELL} rx={4} fill={fits ? "rgba(22,163,74,0.22)" : "rgba(124,58,237,0.18)"} stroke={fits ? "#16a34a" : "#7c3aed"} strokeWidth={2.5} />
        {Array.from({ length: rows }, (_, r) => Array.from({ length: cols }, (_, c) => (
          <rect key={`f${c}-${r}`} x={PAD + c * CELL + 3} y={PAD + r * CELL + 3} width={CELL - 6} height={CELL - 6} rx={4} fill={fits ? "rgba(22,163,74,0.18)" : "rgba(124,58,237,0.14)"} />
        )))}
        <rect x={PAD} y={PAD} width={target.cols * CELL} height={target.rows * CELL} fill="none" stroke="#b45309" strokeWidth={2.5} strokeDasharray="7 5" />
        <circle cx={PAD + cols * CELL} cy={PAD + rows * CELL} r={11} fill="#f97316" stroke="#9a3412" strokeWidth={2} />
      </svg>
      <div className={`${readoutBeside ? "max-w-[250px] shrink-0 " : ""}flex flex-wrap items-center justify-center gap-2 rounded-[14px] border border-[rgba(214,184,108,0.5)] bg-white px-3 py-1.5 text-lg font-black`} aria-live="polite">
        <span className="rounded-[10px] px-2 py-0.5 text-[#b45309]" style={{ background: "rgba(245,158,11,0.16)" }}>{plural(rows, "row")}</span>
        <span className="text-[#a98b52]">×</span>
        <span className="rounded-[10px] px-2 py-0.5 text-[#0f766e]" style={{ background: "rgba(13,148,136,0.14)" }}>{plural(cols, "column")}</span>
        {fits ? <span className="text-[15px] text-[#16a34a]">covers it</span> : <span className="text-[15px] text-[#7a5d33]">Drag the orange corner to the dashed line</span>}
      </div>
    </div>
  );
}
