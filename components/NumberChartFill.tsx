"use client";

import { useMemo, useState } from "react";
import DragPiece from "@/components/drag/DragPiece";

const COLS = 10;

/** Lights the row and column of the space a tile is held over, so "one more, ten more" can be checked. */
function lineLightRules(rows: number) {
  const rules: string[] = [];
  for (let c = 0; c < COLS; c += 1) rules.push(`[data-chart]:has([data-drag-over][data-col="${c}"]) [data-col="${c}"]`);
  for (let r = 0; r < rows; r += 1) rules.push(`[data-chart]:has([data-drag-over][data-row="${r}"]) [data-row="${r}"]`);
  return `${rules.join(",")}{background:#ccfbf1;border-color:#5eead4}`;
}

/**
 * Fill the gaps in a number chart: each number tile is dragged into its space (or tapped, then its
 * space tapped). The row and column of the space under a held tile light up. A tile dropped in the
 * wrong space glides home with a clue about where that space sits.
 */
export default function NumberChartFill({ min, max, missing, onComplete }: { min: number; max: number; missing: number[]; onComplete: () => void }) {
  const [filled, setFilled] = useState<number[]>([]);
  const [active, setActive] = useState<number | null>(null);
  const [clue, setClue] = useState("");
  const missingSet = useMemo(() => new Set(missing), [missing]);
  const numbers = useMemo(() => Array.from({ length: max - min + 1 }, (_, i) => min + i), [min, max]);
  const rows = Math.ceil(numbers.length / COLS);
  const lit = useMemo(() => lineLightRules(rows), [rows]);

  function place(tile: number, space: number) {
    setActive(null);
    if (tile !== space) {
      const before = space - 1 >= min ? space - 1 : null;
      const after = space + 1 <= max ? space + 1 : null;
      return setClue(`${tile} does not go there. That space sits ${before !== null && after !== null ? `between ${before} and ${after}` : before !== null ? `after ${before}` : `before ${after}`}.`);
    }
    setClue("");
    const next = [...filled, tile];
    setFilled(next);
    if (next.length === missing.length) setTimeout(() => onComplete(), 500);
  }

  return (
    <div className="flex w-full flex-col gap-3">
      <style>{lit}</style>
      <div className="flex flex-wrap items-center gap-3">
        <span className="text-[15px] font-extrabold uppercase tracking-[0.12em] text-[#3f5f59]">Numbers to place</span>
        {missing.map((tile) => filled.includes(tile) ? (
          <span key={tile} className="h-14 w-20 rounded-xl border-2 border-dashed border-[#cdebe4]" />
        ) : (
          <DragPiece
            key={tile}
            label={`Number ${tile}. Drag it to its space, or tap it and then tap the space`}
            accepts={(id) => id.startsWith("space-")}
            onPlace={(id) => (id ? place(tile, Number(id.slice(6))) : setActive(active === tile ? null : tile))}
            className={`grid h-14 w-20 place-items-center rounded-xl border-2 border-b-[5px] bg-white font-[family-name:var(--font-display)] text-[26px] font-black text-[#134e4a] ${active === tile ? "border-[#0f9f8f] ring-4 ring-[#2dd4bf]/40" : "border-[#99f6e4]"}`}
          >
            {tile}
          </DragPiece>
        ))}
        <span className="ml-auto rounded-full border-2 border-[#99f6e4] px-3 py-1 text-[15px] font-extrabold text-[#0f766e]">{filled.length} of {missing.length} home</span>
      </div>
      <div data-chart className="grid gap-1.5" style={{ gridTemplateColumns: `repeat(${COLS}, minmax(0, 1fr))` }}>
        {numbers.map((n, index) => {
          const gap = missingSet.has(n) && !filled.includes(n);
          const cell = { "data-row": Math.floor(index / COLS), "data-col": index % COLS };
          return gap ? (
            <button
              key={n}
              type="button"
              {...cell}
              data-drop-target={`space-${n}`}
              aria-label="Empty space"
              onClick={() => (active !== null ? place(active, n) : undefined)}
              className="rounded-lg border-2 border-dashed border-[#94a3b8] bg-[#f8fafc] py-1.5 text-[18px] font-black text-[#64748b] data-[drag-over]:border-[#f97316] data-[drag-over]:bg-[#fff7ed]"
            >
              ?
            </button>
          ) : (
            <span key={n} {...cell} className={`rounded-lg border-2 py-1.5 text-center text-[18px] font-black ${missingSet.has(n) ? "border-[#0f766e] bg-[#0f766e] text-white" : "border-[#e2f3ef] bg-white text-[#134e4a]"}`}>
              {n}
            </span>
          );
        })}
      </div>
      <p aria-live="polite" className={`m-0 min-h-6 text-center text-[16px] font-bold ${clue ? "text-[#b45309]" : "text-[#3f5f59]"}`}>
        {clue || "Drag each number onto its space, or tap it and then tap the space. The row and column light up as you go."}
      </p>
    </div>
  );
}
