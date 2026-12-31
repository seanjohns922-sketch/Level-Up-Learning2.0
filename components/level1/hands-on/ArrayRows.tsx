"use client";

import { useState } from "react";
import DragPiece from "@/components/drag/DragPiece";
import { Counter } from "@/components/ground/hands-on/TenFrameBuilder";
import { speak } from "@/lib/speak";

const SLOT = 52;

/**
 * The running total said and shown beside each counted row: 2, 4, 6. counted[row] is the turn the
 * row was counted on (1 for the first), or 0 while it has not been counted.
 */
export const countedOn = (rows: number[], counted: number[]) =>
  rows.map((_, row) => (counted[row] ? rows.reduce((sum, n, other) => (counted[other] && counted[other]! <= counted[row]! ? sum + n : sum), 0) : null));

/** Counts a row on its turn: the next number after every row already counted. */
export const countRow = (counted: number[], row: number) => (counted[row] ? counted : counted.map((turn, other) => (other === row ? Math.max(0, ...counted) + 1 : turn)));

/**
 * Rows of equal groups. Build: counters are dragged from the pile into the rows (or the pile is
 * tapped to fill the next space), and each row that fills glows and counts on aloud (2, 4, 6).
 * Touch: the rows are already full, and touching each one in turn counts on the same way.
 */
export default function ArrayRows({ size, filled, counted, pile, label = "Row", slot = SLOT, showPileCount = true, hideFinalTotal = false, finalMark = "", assessmentMode = false, twoColumns = false, dense = false, onAdd, onTake, onTouch }: {
  /** Spaces in each row. */
  size: number[];
  /** Counters in each row. */
  filled: number[];
  /** The turn each row was counted on, or 0 (see countedOn). */
  counted: number[];
  /** Counters still in the pile; null when the rows start full (touch to count). */
  pile: number | null;
  label?: string;
  /** How wide each counter space is; big arrays use smaller spaces so they stay on screen. */
  slot?: number;
  /** Shows "N left in the pile". Off when the pile size is the answer. */
  showPileCount?: boolean;
  /** Leaves the last running total unwritten once every row is counted, when that total is the answer. */
  hideFinalTotal?: boolean;
  /** What stands in the hidden last total's place ("?" at Level 2, L2-NN-02); blank by default. */
  finalMark?: string;
  /** A weekly quiz: no pile count, no running totals and no numbered row names, which count for the child. */
  assessmentMode?: boolean;
  /** Many equal groups sit in two columns (groups 1-5, then 6-10; or 1-3, then 4-5), so the board fits an iPad screen (Level 2, L2-NN-02). An array never does: its rows stay one block. */
  twoColumns?: boolean;
  /** Tight rows (less padding, less space between them), so a ten-row array fits an iPad screen as one block (Level 2). */
  dense?: boolean;
  onAdd?: () => void;
  onTake?: (row: number) => void;
  onTouch?: (row: number) => void;
}) {
  const lastTurn = counted.every(Boolean) ? Math.max(...counted) : 0;
  const hiddenFinal = (row: number) => hideFinalTotal && lastTurn > 0 && counted[row] === lastTurn;
  const totals = countedOn(size, counted).map((total, row) => (assessmentMode || hiddenFinal(row) ? null : total));
  // Rows fill in order, so the running totals read 2, 4, 6 down the page.
  const nextRow = filled.findIndex((count, row) => count < size[row]!);
  const lastFilled = filled.reduce((last, count, row) => (count ? row : last), -1);
  const build = pile !== null;
  return (
    <div className={`grid gap-3 ${build ? "sm:grid-cols-[180px_1fr]" : ""}`}>
      {build ? (
        <div className="flex flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-[#fcd9a0] bg-[#fffbeb] p-3">
          <span className="self-start text-[15px] font-extrabold uppercase tracking-[0.12em] text-[#92400e]">Counters</span>
          <div className="relative grid h-24 w-28 place-items-center">
            {pile ? (
              <DragPiece label="A counter. Drag it into a row, or tap to fill the next space" accepts={(target) => target === `row-${nextRow}`} onPlace={() => onAdd?.()} className="grid h-16 w-16 place-items-center rounded-full">
                <Counter part="b" size={56} />
              </DragPiece>
            ) : <span className="text-[17px] font-bold text-[#92400e]">All in!</span>}
          </div>
          {showPileCount && !assessmentMode ? <span className="text-[15px] font-bold text-[#92400e]">{pile} left in the pile</span> : null}
        </div>
      ) : null}
      <div className={twoColumns ? "grid grid-flow-col justify-center gap-x-6 gap-y-2 rounded-xl border-2 border-[#cdebe4] bg-[#f8fdfc] p-3" : `flex flex-col items-center ${dense ? "gap-1 p-2" : "gap-2 p-3"} rounded-xl border-2 border-[#cdebe4] bg-[#f8fdfc]`}
        style={twoColumns ? { gridTemplateRows: `repeat(${Math.ceil(size.length / 2)}, auto)` } : undefined}>
        {size.map((spaces, row) => {
          const open = build && row === nextRow;
          const last = build && row === lastFilled;
          const rowBox = `flex gap-2 rounded-xl border-[3px] ${dense ? "p-1" : "p-1.5"} ${counted[row] ? "border-[#5eead4] bg-[#ccfbf1]" : open ? "border-dashed border-[#fb923c] bg-white" : "border-dashed border-[#cbd5e1] bg-white"}`;
          const cells = Array.from({ length: spaces }, (_, cell) => {
            const has = cell < filled[row]!;
            return (
              <span key={cell} className={`grid place-items-center rounded-full ${has ? "" : "border-[3px] border-dashed border-[#cbd5e1]"}`} style={{ width: slot, height: slot }}>
                {has && last && cell === filled[row]! - 1
                  ? <button type="button" aria-label="Take this counter back out" onClick={() => onTake?.(row)} className="grid place-items-center rounded-full"><Counter part="b" size={slot - 6} /></button>
                  : has ? <Counter part="b" size={slot - 6} /> : null}
              </span>
            );
          });
          return (
            <div key={row} className="flex items-center gap-3">
              {assessmentMode ? null : <span className="w-16 text-right text-[16px] font-extrabold text-[#3f5f59]">{label} {row + 1}</span>}
              {build ? (
                <div data-drop-target={open ? `row-${row}` : undefined} className={`${rowBox} data-[drag-over]:ring-4 data-[drag-over]:ring-amber-300`}>{cells}</div>
              ) : (
                <button type="button" data-count-row={row} aria-label={`Count ${label.toLowerCase()} ${row + 1}`} disabled={Boolean(counted[row])} onClick={() => onTouch?.(row)} className={`${rowBox} transition active:scale-95 disabled:cursor-default`}>{cells}</button>
              )}
              {assessmentMode ? null : <span aria-live="polite" className={`w-12 font-[family-name:var(--font-display)] font-black text-[#0f766e] ${dense ? "text-[24px] leading-none" : "text-[30px]"}`}>{totals[row] ?? (hiddenFinal(row) ? finalMark : "")}</span>}
            </div>
          );
        })}
      </div>
    </div>
  );
}

/** Says the running total for a row once it is counted; `keepFinal` leaves the last one (the answer) unsaid. */
export function sayRowTotal(size: number[], counted: number[], row: number, keepFinal = false) {
  const total = countedOn(size, counted)[row];
  if (keepFinal && counted.every(Boolean)) return;
  if (total) void speak(String(total));
}

/**
 * Building an array row by row: rows fill in order from one pile, each full row is counted on its
 * turn, and the running total (2, 4, 6) is said as a row fills (not in a weekly quiz: assessmentMode).
 */
export function useArrayBuild(rows: number, cols: number, assessmentMode = false) {
  const [placed, setPlaced] = useState(0);
  const total = rows * cols;
  const size = Array<number>(rows).fill(cols);
  const filled = size.map((_, row) => Math.min(cols, Math.max(0, placed - row * cols)));
  return {
    done: placed === total,
    rows: {
      size,
      filled,
      counted: filled.map((count, row) => (count === cols ? row + 1 : 0)),
      pile: total - placed,
      onAdd() {
        if (placed >= total) return;
        setPlaced(placed + 1);
        if (!assessmentMode && (placed + 1) % cols === 0) void speak(String(placed + 1));
      },
      onTake: () => setPlaced(Math.max(0, placed - 1)),
    },
  };
}
