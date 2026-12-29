"use client";

import { useEffect, useState } from "react";
import DragPiece from "@/components/drag/DragPiece";
import { DragSecondaryButton } from "@/components/drag/DragTaskKit";
import NumbotArtwork from "@/components/legends/NumbotArtwork";
import { blocksLabel } from "@/lib/split-blocks";
import { speak } from "@/lib/speak";

const LINE = "jump-line";

/**
 * An open number line: the child drags +10 and +1 jumps (or -10 and -1) onto the line from the
 * start number, or taps a jump to make it. Each jump is drawn as an arc and its landing is labelled
 * and said aloud, until every ten and one of the number added (or taken away) has been jumped.
 */
export default function OpenJumps({ start, tens, ones, direction, onReady }: {
  start: number;
  tens: number;
  ones: number;
  direction: 1 | -1;
  onReady: (ready: boolean) => void;
}) {
  const [jumps, setJumps] = useState<number[]>([]);
  const usedTens = jumps.filter((size) => size === 10).length;
  const usedOnes = jumps.length - usedTens;
  const ready = usedTens === tens && usedOnes === ones;
  useEffect(() => onReady(ready), [ready, onReady]);

  const path = jumps.reduce((landed, size) => [...landed, landed[landed.length - 1]! + direction * size], [start]);
  const end = start + direction * (tens * 10 + ones);
  const lo = Math.min(start, end) - 2;
  const hi = Math.max(start, end) + 2;
  const x = (value: number) => ((value - lo) / (hi - lo)) * 100;
  const here = path[path.length - 1]!;
  const sign = direction === 1 ? "+" : "−";

  function jump(size: 10 | 1) {
    if ((size === 10 ? usedTens >= tens : usedOnes >= ones)) return;
    setJumps([...jumps, size]);
    void speak(String(here + direction * size));
  }

  const token = (size: 10 | 1, left: number) => (
    <div className="flex flex-col items-center gap-1">
      <DragPiece
        label={`A jump of ${sign}${size}. Drag it onto the line, or tap to jump`}
        disabled={left === 0}
        accepts={(target) => target === LINE}
        onPlace={() => jump(size)}
        className={`grid place-items-center rounded-2xl border-[3px] font-[family-name:var(--font-display)] font-black text-white disabled:opacity-30 ${size === 10 ? "h-[64px] w-[96px] border-[#0f766e] bg-[#14b8a6] text-[30px]" : "h-[56px] w-[72px] border-[#c2410c] bg-[#fb923c] text-[26px]"}`}
      >
        {sign}{size}
      </DragPiece>
      <span className="text-[15px] font-extrabold text-[#3f5f59]">{left} left</span>
    </div>
  );

  return (
    <div className="flex flex-col gap-3">
      <div data-drop-target={LINE} data-open-jumps className="relative rounded-xl border-2 border-[#cdebe4] bg-[#f8fdfc] px-10 pb-3 pt-2 data-[drag-over]:ring-4 data-[drag-over]:ring-amber-300">
        <div className="flex flex-wrap items-center gap-2">
          <span className="rounded-full bg-[#0f766e] px-3 py-1 text-[15px] font-extrabold text-white">Start at {start}</span>
          <span className="rounded-full bg-white px-3 py-1 text-[15px] font-extrabold text-[#134e4a] shadow-sm">
            {direction === 1 ? "Jump" : "Jump back"} {blocksLabel({ tens, ones })}
          </span>
        </div>
        <div className="relative h-[190px]">
          <svg aria-hidden className="absolute inset-x-0 top-0 h-[150px] w-full overflow-visible" viewBox="0 0 100 150" preserveAspectRatio="none">
            {path.slice(1).map((to, index) => {
              const from = path[index]!;
              const rise = jumps[index] === 10 ? 92 : 44;
              return <path key={index} d={`M${x(from)} 128 Q${(x(from) + x(to)) / 2} ${128 - rise} ${x(to)} 128`} fill="none" stroke={jumps[index] === 10 ? "#0f9f8f" : "#f97316"} strokeWidth="3.5" strokeLinecap="round" vectorEffect="non-scaling-stroke" />;
            })}
          </svg>
          {path.slice(1).map((to, index) => {
            const from = path[index]!;
            const ten = jumps[index] === 10;
            return (
              <span key={`size-${index}`} aria-hidden className={`absolute -translate-x-1/2 font-[family-name:var(--font-display)] font-black ${ten ? "top-[22px] text-[18px] text-[#0f766e]" : "top-[66px] text-[13px] text-[#c2410c]"}`} style={{ left: `${(x(from) + x(to)) / 2}%` }}>
                {sign}{jumps[index]}
              </span>
            );
          })}
          <div className="absolute inset-x-0 top-[126px] h-[5px] rounded-full bg-[#134e4a]" />
          {path.map((value, index) => (
            <div key={`land-${index}`} className="absolute top-[118px] flex -translate-x-1/2 flex-col items-center" style={{ left: `${x(value)}%` }}>
              <span className={`h-[20px] w-[20px] rounded-full border-[3px] ${index === 0 ? "border-[#0f766e] bg-white" : "border-[#0f766e] bg-[#ccfbf1]"}`} />
              <span className={`mt-1 font-[family-name:var(--font-display)] font-black leading-none ${index === 0 || jumps[index - 1] === 10 || index === path.length - 1 ? "text-[20px] text-[#134e4a]" : "text-[15px] text-[#3f5f59]"}`}>{value}</span>
            </div>
          ))}
          <div aria-hidden className="pointer-events-none absolute top-[58px] -translate-x-1/2 transition-[left] duration-300 ease-out motion-reduce:transition-none" style={{ left: `${x(here)}%` }}>
            <NumbotArtwork level={2} className="h-[60px] w-[60px]" />
          </div>
        </div>
      </div>
      <div className="flex flex-wrap items-center justify-center gap-4 rounded-xl bg-[#f0fbf8] px-4 py-3">
        <span className="text-sm font-extrabold uppercase tracking-[0.12em] text-[#3f5f59]">Jumps</span>
        {tens ? token(10, tens - usedTens) : null}
        {ones ? token(1, ones - usedOnes) : null}
        <span aria-live="polite" className="min-w-0 flex-1 font-[family-name:var(--font-display)] text-[22px] font-black text-[#0f2f2a]">
          {path.join(" → ")}
          {ready ? "" : <span className="ml-2 font-sans text-[17px] font-bold text-[#3f5f59]">· {tens + ones - jumps.length} more</span>}
        </span>
        <DragSecondaryButton onClick={() => setJumps(jumps.slice(0, -1))} disabled={!jumps.length}>Take back</DragSecondaryButton>
      </div>
    </div>
  );
}
