"use client";

import { useState } from "react";
import DragPiece from "@/components/drag/DragPiece";
import { OneCube, TenRod } from "@/components/placevalue/MabPieces";
import { blocksLabel, move, valueOf, type Blocks, type SplitState, type SplitZone } from "@/lib/split-blocks";

const ZONES: Array<{ zone: SplitZone; title: string; box: string; badge: string; label: string }> = [
  { zone: "part1", title: "Part 1", box: "border-[#5eead4] bg-[#f0fdfa]", badge: "bg-[#0f766e]", label: "text-[#0f766e]" },
  { zone: "whole", title: "The whole", box: "border-dashed border-[#cbd5e1] bg-[#f8fafc]", badge: "bg-[#64748b]", label: "text-[#475569]" },
  { zone: "part2", title: "Part 2", box: "border-[#fdba74] bg-[#fff7ed]", badge: "bg-[#ea580c]", label: "text-[#c2410c]" },
];

/**
 * Split the blocks: the number starts built with tens and ones in the middle. Pieces are dragged
 * into Part 1 and Part 2 (or back), and each part's value updates as it grows. Tapping a ten in
 * the middle breaks it into 10 ones; tapping a one deals it to the smaller part; tapping a piece in
 * a part sends it back to the middle. In a weekly quiz (assessmentMode) it shows the blocks only, with
 * no running values, block counts or "a + b so far" sum.
 */
export default function SplitBlocksBoard({ target, state, onChange, assessmentMode = false }: { target: number; state: SplitState; onChange: (next: SplitState) => void; assessmentMode?: boolean }) {
  const [note, setNote] = useState("");
  const parts = { part1: valueOf(state.part1), part2: valueOf(state.part2) };
  const left = valueOf(state.whole);

  function place(from: SplitZone, kind: keyof Blocks, to: string | null) {
    setNote("");
    if (to) return onChange(move(state, from, to as SplitZone, kind));
    if (from !== "whole") return onChange(move(state, from, "whole", kind));
    if (kind === "tens") {
      // Ten loose ones is the most the middle shows, so the cubes always fit.
      if (state.whole.ones >= 10) return setNote("Move some ones into a part first, then break another ten.");
      return onChange({ ...state, whole: { tens: state.whole.tens - 1, ones: state.whole.ones + 10 } });
    }
    onChange(move(state, "whole", parts.part1 <= parts.part2 ? "part1" : "part2", "ones"));
  }

  const pieces = (zone: SplitZone, kind: keyof Blocks) => Array.from({ length: state[zone][kind] }, (_, index) => (
    <DragPiece
      key={`${kind}-${index}`}
      label={kind === "tens"
        ? zone === "whole" ? "A ten. Drag it into a part, or tap to break it into 10 ones" : "A ten. Drag it, or tap to put it back"
        : zone === "whole" ? "A one. Drag it into a part, or tap to put it in a part" : "A one. Drag it, or tap to put it back"}
      accepts={(id) => id !== zone && ZONES.some((z) => z.zone === id)}
      onPlace={(to) => place(zone, kind, to)}
      className="rounded"
    >
      {kind === "tens" ? <TenRod height={110} /> : <OneCube />}
    </DragPiece>
  ));

  return (
    <div className="flex flex-col gap-3">
      <div className="grid grid-cols-3 gap-3">
        {ZONES.map(({ zone, title, box, badge, label }) => {
          const blocks = state[zone];
          const value = zone === "whole" ? left : parts[zone];
          return (
            <div
              key={zone}
              data-drop-target={zone}
              data-split-zone={zone}
              className={`flex min-h-[230px] min-w-0 flex-col gap-2 rounded-xl border-[2.5px] p-3 data-[drag-over]:ring-4 data-[drag-over]:ring-amber-300 ${box}`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className={`text-[15px] font-extrabold uppercase tracking-[0.1em] ${label}`}>{zone === "whole" ? `${title}: ${target}` : title}</span>
                {assessmentMode ? null : <span className={`rounded-full px-3 py-0.5 font-[family-name:var(--font-display)] text-[22px] font-black text-white ${badge}`}>{zone === "whole" ? `${value} left` : value}</span>}
              </div>
              <div className="flex flex-1 flex-wrap content-start items-end justify-center gap-x-3 gap-y-2">
                {blocks.tens ? <div className="flex flex-wrap gap-1.5">{pieces(zone, "tens")}</div> : null}
                {blocks.ones ? <div className={`grid gap-1 ${blocks.ones > 10 ? "grid-cols-[repeat(5,26px)]" : "grid-cols-[repeat(3,26px)]"}`}>{pieces(zone, "ones")}</div> : null}
              </div>
              <div className={`text-center text-[15px] font-bold ${label}`}>
                {value ? (assessmentMode ? null : blocksLabel(blocks)) : zone === "whole" ? "All moved!" : "Drop blocks here"}
              </div>
            </div>
          );
        })}
      </div>
      {assessmentMode ? (
        note ? <p className="m-0 text-center text-[16px] font-bold text-[#b45309]">{note}</p> : null
      ) : (
        <div aria-live="polite" className="flex flex-wrap items-baseline justify-center gap-x-3 rounded-xl bg-[#f0fbf8] px-4 py-2 text-center">
          <span className="font-[family-name:var(--font-display)] text-[28px] font-black text-[#0f2f2a]">
            <span className="text-[#0f766e]">{parts.part1}</span> + <span className="text-[#ea580c]">{parts.part2}</span>{left ? " so far" : ` = ${target}`}
          </span>
          {left ? <span className="text-[17px] font-bold text-[#3f5f59]">{left} still in the middle</span> : null}
          {note ? <span className="basis-full text-[16px] font-bold text-[#b45309]">{note}</span> : null}
        </div>
      )}
    </div>
  );
}
