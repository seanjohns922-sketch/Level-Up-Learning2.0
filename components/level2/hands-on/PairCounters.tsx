"use client";

import { useEffect, useState } from "react";
import DragPiece from "@/components/drag/DragPiece";
import { Counter } from "@/components/ground/hands-on/TenFrameBuilder";

const LEFTOVER = "rounded-full shadow-[0_0_0_6px_#fde68a] animate-pulse motion-reduce:animate-none";

/** A ten already paired up: two rows of five, every counter with a partner. */
function PairedTen() {
  return (
    <div className="flex flex-col items-center gap-1 rounded-xl border-2 border-[#99f6e4] bg-white p-2">
      <div className="grid grid-flow-col grid-rows-2 gap-1">
        {Array.from({ length: 10 }, (_, index) => <Counter key={index} part="a" size={20} />)}
      </div>
      <span className="text-[13px] font-extrabold text-[#0f766e]">10 = 5 pairs</span>
    </div>
  );
}

/**
 * Pair them up: counters are dragged from the pile into pair boxes (or tapped to fill the next
 * space). Even means every counter has a partner; odd means one is left over, and it glows.
 * Past 20 the tens arrive already paired (every ten is 5 pairs), so only the ones are paired.
 */
export default function PairCounters({ value, onReady }: { value: number; onReady: (ready: boolean) => void }) {
  const tens = value > 20 ? Math.floor(value / 10) : 0;
  const loose = value - tens * 10;
  const boxes = Math.floor(loose / 2);
  const [placed, setPlaced] = useState(0);
  const ready = placed === boxes * 2;
  useEffect(() => onReady(ready), [ready, onReady]);
  const pile = loose - placed;

  // Boxes fill in order, two to a box: a drop on any box (or a tap) fills the next space.
  const place = () => { if (!ready) setPlaced(placed + 1); };

  return (
    <div className="flex flex-col gap-3">
      <div className="grid gap-3 md:grid-cols-[240px_1fr]">
        <div className="flex flex-col gap-2 rounded-xl border-2 border-dashed border-[#fcd9a0] bg-[#fffbeb] p-3">
          <span className="text-[15px] font-extrabold uppercase tracking-[0.12em] text-[#92400e]">{tens ? `${loose} ones to pair` : `${value} counters`}</span>
          <div className="flex min-h-[72px] flex-wrap content-start gap-2">
            {Array.from({ length: pile }, (_, index) => (
              <DragPiece key={index} label={ready ? "This counter has no partner" : "A counter. Drag it into a pair box, or tap it"} disabled={ready} accepts={(target) => target.startsWith("pair-")} onPlace={place} className={`grid h-12 w-12 place-items-center rounded-full ${ready ? LEFTOVER : ""}`}>
                <Counter part="b" size={44} />
              </DragPiece>
            ))}
            {!pile ? <span className="text-[16px] font-bold text-[#92400e]">All paired!</span> : null}
          </div>
          {ready && pile ? <span className="text-[16px] font-extrabold text-[#b45309]">This one has no partner.</span> : null}
        </div>
        <div className="flex flex-wrap content-start items-start gap-3 rounded-xl border-2 border-[#cdebe4] bg-[#f8fdfc] p-3">
          {Array.from({ length: tens }, (_, index) => <PairedTen key={`ten-${index}`} />)}
          {Array.from({ length: boxes }, (_, box) => {
            const filled = Math.max(0, Math.min(2, placed - box * 2));
            const waiting = box === Math.floor(placed / 2) && !ready;
            return (
              <div key={box} data-drop-target={`pair-${box}`} data-pair-box={filled === 2 ? "full" : "open"} className={`flex flex-col items-center gap-1 rounded-xl border-2 p-2 data-[drag-over]:ring-4 data-[drag-over]:ring-amber-300 ${filled === 2 ? "border-[#5eead4] bg-[#f0fdfa]" : waiting ? "border-dashed border-[#f97316] bg-[#fff7ed]" : "border-dashed border-[#cdebe4] bg-white"}`}>
                <div className="flex gap-1.5">
                  {[0, 1].map((slot) => <span key={slot} className="grid h-11 w-11 place-items-center rounded-full border-2 border-dashed border-[#cdebe4]">{slot < filled ? <Counter part="b" size={40} /> : null}</span>)}
                </div>
                <span className={`text-[13px] font-extrabold uppercase ${filled === 2 ? "text-[#0f766e]" : "text-[#94a3b8]"}`}>{filled === 2 ? "pair" : waiting ? "waiting" : ""}</span>
              </div>
            );
          })}
          {!tens && !boxes ? <span className="text-[16px] font-bold text-[#3f5f59]">Only one counter: it has no partner.</span> : null}
        </div>
      </div>
      <div aria-live="polite" className="flex flex-wrap items-center justify-center gap-x-3 rounded-xl bg-[#f0fbf8] px-4 py-2.5 text-center">
        <span className="font-[family-name:var(--font-display)] text-[22px] font-black text-[#0f2f2a]">{tens * 5 + Math.floor(placed / 2)} {tens * 5 + Math.floor(placed / 2) === 1 ? "pair" : "pairs"} made</span>
        <span className="text-[17px] font-bold text-[#3f5f59]">· Even: every counter has a partner. Odd: one is left over.</span>
      </div>
    </div>
  );
}
