"use client";

import { useState } from "react";
import { Box, Diamond } from "lucide-react";
import DragPiece from "@/components/drag/DragPiece";
import { DragCheckButton, DragHintBar, DragSecondaryButton } from "@/components/drag/DragTaskKit";

type Representation = "numbers" | "shapes" | "objects";

function Term({ value, representation }: { value: number; representation: Representation }) {
  if (representation === "numbers" || value === 0) return <span className="font-[family-name:var(--font-display)] text-[30px] font-black">{value}</span>;
  const Icon = representation === "objects" ? Box : Diamond;
  return (
    <span className="flex max-w-[120px] flex-wrap justify-center gap-1" aria-label={`${value} ${representation}`}>
      {Array.from({ length: value }, (_, index) => <Icon key={index} className="h-5 w-5 text-teal-700" aria-hidden />)}
    </span>
  );
}

/**
 * Build the pattern: tiles are dragged from the palette into the next empty space (or tapped to
 * fill it), and a placed tile is tapped to take it back. Check marks the terms built, in order.
 */
export default function PatternTiles({ start, slots, tiles, representation, onCheck }: {
  start: number;
  slots: number;
  tiles: number[];
  representation: Representation;
  onCheck: (built: number[]) => void;
}) {
  const [built, setBuilt] = useState<number[]>([]);
  const full = built.length === slots;
  const box = "flex min-h-[96px] min-w-[110px] items-center justify-center rounded-xl border-[2.5px] p-2";
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-center gap-3 rounded-xl border-2 border-[#cdebe4] bg-[#f8fdfc] p-3">
        <div className={`${box} border-[#0f766e] bg-white`}><Term value={start} representation={representation} /></div>
        {Array.from({ length: slots }, (_, index) => {
          const value = built[index];
          return value === undefined ? (
            <div key={index} data-drop-target={index === built.length ? "next-term" : undefined} className={`${box} border-dashed ${index === built.length ? "border-[#f97316] bg-[#fff7ed]" : "border-[#cdebe4] bg-white"} data-[drag-over]:ring-4 data-[drag-over]:ring-amber-300`}>
              <span className="text-[26px] font-black text-[#9fd9cf]">?</span>
            </div>
          ) : (
            <button key={index} type="button" aria-label={`Term ${value}. Tap to take it back`} disabled={index !== built.length - 1} onClick={() => setBuilt(built.slice(0, -1))} className={`${box} border-[#0f9f8f] bg-[#f0fdfa] disabled:opacity-100`}>
              <Term value={value} representation={representation} />
            </button>
          );
        })}
      </div>
      <div className="flex flex-wrap items-center justify-center gap-3">
        <span className="text-sm font-extrabold uppercase tracking-[0.12em] text-[#3f5f59]">Tiles</span>
        {tiles.map((value) => (
          <DragPiece key={value} label={`Tile ${value}. Drag it into the next space, or tap it`} disabled={full} accepts={(target) => target === "next-term"} onPlace={() => setBuilt(full ? built : [...built, value])} className={`${box} border-[#cdebe4] bg-white disabled:opacity-40`}>
            <Term value={value} representation={representation} />
          </DragPiece>
        ))}
      </div>
      <DragHintBar actions={<>
        <DragSecondaryButton onClick={() => setBuilt([])} disabled={!built.length}>Start again</DragSecondaryButton>
        <DragCheckButton onClick={() => onCheck(built)} disabled={!full} />
      </>}>
        {full ? "Your pattern is built. Check it." : `${slots - built.length} more ${slots - built.length === 1 ? "term" : "terms"} to build.`}
      </DragHintBar>
    </div>
  );
}
