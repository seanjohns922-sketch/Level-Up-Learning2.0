"use client";

import DragPiece from "@/components/drag/DragPiece";
import { Counter } from "@/components/ground/hands-on/TenFrameBuilder";

const CELL = 36;
/** Smaller cells once a collection needs more than six frames, so up to 120 still fits an iPad. */
const SMALL_CELL = 26;
const tens = (n: number) => `${n} ${n === 1 ? "ten" : "tens"}`;

/** A small scatter for loose counters that is the same on every render (no Math.random). */
const nudge = (index: number) => ({ x: ((index * 37) % 11) - 5, y: ((index * 53) % 13) - 6 });

/** What the frames show so far, in words: "2 tens and 8 in the next ten". */
export function bundleSummary(placed: number): string {
  const full = Math.floor(placed / 10);
  const extra = placed % 10;
  if (!full) return `${extra} in the first ten`;
  return extra ? `${tens(full)} and ${extra} in the next ten` : tens(full);
}

/**
 * Bundle into tens: counters are dragged (or tapped) into ten-frames. A full frame closes with a
 * "10" badge and a new one opens, so 34 is seen as 3 tens and 4 more before it is named. Counters
 * come from a loose collection (each one dragged in) or from a supply that never runs out, which
 * also offers a whole ten at once. Tapping a counter in a frame takes one back out, except in the
 * ready-made tens a large collection starts with.
 */
export default function BundleTens({ placed, loose = 0, supply = false, max = Infinity, readyTens = 0, onAdd, onTake }: {
  placed: number;
  /** Loose counters still to bundle, drawn one by one. */
  loose?: number;
  /** A pile that never runs out, with a single counter and a full ten to drag. */
  supply?: boolean;
  /** No more counters go in once this many are placed. */
  max?: number;
  /** Tens already bundled when the task starts: they stay closed and cannot be taken apart. */
  readyTens?: number;
  onAdd: (count: 1 | 10) => void;
  onTake: () => void;
}) {
  const full = Math.floor(placed / 10);
  // A new frame opens only once the last one is full, so the frames never give away how many tens to expect.
  const frames = placed < max && (loose > 0 || supply) ? full + 1 : Math.ceil(placed / 10) || 1;
  const accepts = (target: string) => target === "frames";
  const cell = Number.isFinite(max) && max > 60 ? SMALL_CELL : CELL;
  return (
    <div className="flex flex-col gap-3">
      {supply ? (
        <div className="flex flex-wrap items-center justify-center gap-4 rounded-2xl border-2 border-dashed border-[#fcd9a0] bg-[#fffbeb] px-4 py-3">
          <span className="text-[15px] font-extrabold uppercase tracking-[0.12em] text-[#92400e]">Counters</span>
          <DragPiece label="One counter. Drag it into a ten-frame, or tap to add it" disabled={placed >= max} accepts={accepts} onPlace={() => onAdd(1)} className="grid h-16 w-16 place-items-center rounded-full disabled:opacity-40">
            <Counter part="b" size={46} />
          </DragPiece>
          <DragPiece label="A full ten. Drag it into the frames, or tap to add ten" disabled={placed + 10 > max} accepts={accepts} onPlace={() => onAdd(10)} className="rounded-xl disabled:opacity-40">
            <span aria-hidden className="grid grid-cols-5 gap-1 rounded-xl bg-[#0f766e] p-1.5">
              {Array.from({ length: 10 }, (_, index) => <Counter key={index} part="b" size={20} />)}
            </span>
          </DragPiece>
        </div>
      ) : (
        <div className="flex min-h-[84px] flex-col gap-1 rounded-2xl border-2 border-dashed border-[#fcd9a0] bg-[#fffbeb] px-4 py-2">
          <span className="text-[15px] font-extrabold uppercase tracking-[0.12em] text-[#92400e]">Loose counters</span>
          <div className="flex flex-wrap items-center justify-center gap-x-1.5 gap-y-1">
            {Array.from({ length: loose }, (_, index) => (
              <DragPiece key={index} label="A loose counter. Drag it into a ten-frame, or tap it" accepts={accepts} onPlace={() => onAdd(1)} className="grid h-11 w-11 place-items-center rounded-full">
                <span style={{ transform: `translate(${nudge(index).x}px, ${nudge(index).y}px)` }}><Counter part="b" size={36} /></span>
              </DragPiece>
            ))}
            {!loose ? <span className="py-2 text-[17px] font-bold text-[#92400e]">All bundled!</span> : null}
          </div>
        </div>
      )}
      <div data-drop-target="frames" className="flex flex-wrap items-start justify-center gap-x-4 gap-y-3 rounded-2xl p-1 data-[drag-over]:ring-4 data-[drag-over]:ring-amber-300">
        {Array.from({ length: frames }, (_, frame) => {
          const inFrame = Math.min(10, Math.max(0, placed - frame * 10));
          const closed = inFrame === 10;
          return (
            <div key={frame} className="flex flex-col items-center gap-1">
              <div data-ten-frame className={`relative grid grid-cols-5 gap-1.5 rounded-2xl p-2 ${closed ? "bg-[#0f766e]" : "bg-[#5eaaa0]"}`}>
                {Array.from({ length: 10 }, (_, offset) => {
                  const filled = offset < inFrame;
                  const next = offset === inFrame && placed < max;
                  return (
                    <div key={offset} style={{ width: cell, height: cell }} className={`grid place-items-center rounded-lg ${next ? "border-[3px] border-dashed border-[#f97316] bg-[#fff7ed]" : "bg-white"}`}>
                      {filled && frame < readyTens ? <Counter part="b" size={cell - 8} /> : filled ? (
                        <button type="button" aria-label="Take this counter back out" onClick={onTake} className="grid h-full w-full place-items-center">
                          <Counter part="b" size={cell - 8} />
                        </button>
                      ) : null}
                    </div>
                  );
                })}
                {closed ? <span className="absolute -right-3 -top-3 rounded-full border-[3px] border-white bg-[#0f766e] px-2.5 font-[family-name:var(--font-display)] text-[20px] font-black text-white">10</span> : null}
              </div>
              <span className={`text-[15px] font-extrabold ${closed ? "text-[#0f766e]" : "text-[#b45309]"}`}>{closed ? tens(frame + 1) : `${inFrame} so far`}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
