"use client";

import { useState } from "react";
import DragPiece from "@/components/drag/DragPiece";
import { DragCheckButton, DragSecondaryButton } from "@/components/drag/DragTaskKit";

type Slots = Array<Array<number | null>>;
/** The operation of one sentence frame: addition and subtraction families, or multiplication and division. */
export type FactSign = "+" | "-" | "×" | "÷";
const SHOWN: Record<FactSign, string> = { "+": "+", "-": "−", "×": "×", "÷": "÷" };

/** The sentence a filled frame reads, written the way the fact-family answers are stored. */
export const frameSentence = (frame: Array<number | null>, sign: FactSign) => `${frame[0]} ${sign} ${frame[1]} = ${frame[2]}`;

const tile = "grid h-[60px] min-w-[72px] place-items-center rounded-xl border-[3px] px-2 font-[family-name:var(--font-display)] text-[28px] font-black";

/**
 * Build the fact family: copies of the three family numbers are dragged into the sentence frames
 * (or a number is tapped to fill the next box; a filled box is tapped to empty it). The fact
 * triangle beside them shows the whole on top and the two parts below.
 */
export default function FactFamilyBuild({ family, frames, onCheck }: {
  family: [number, number, number];
  frames: FactSign[];
  onCheck: (sentences: string[]) => void;
}) {
  const [a, b, whole] = family;
  const [slots, setSlots] = useState<Slots>(() => frames.map(() => [null, null, null]));
  const built = slots.filter((frame) => frame.every((value) => value !== null)).length;
  const full = built === frames.length;

  const put = ([frame, box]: [number, number], value: number | null) => setSlots(slots.map((row, f) => (f === frame ? row.map((cell, i) => (i === box ? value : cell)) : row)));
  const nextEmpty = (): [number, number] | null => {
    const frame = slots.findIndex((row) => row.includes(null));
    return frame < 0 ? null : [frame, slots[frame]!.indexOf(null)];
  };
  const fill = (value: number, target: string | null) => {
    const at = target ? (target.slice(5).split("-").map(Number) as [number, number]) : nextEmpty();
    if (at) put(at, value);
  };

  return (
    <div className="flex flex-col gap-3">
      <div className="grid gap-4 md:grid-cols-[250px_1fr]">
        <div className="flex flex-col items-center gap-2 rounded-xl border-2 border-[#cdebe4] bg-[#f8fdfc] p-3">
          <span className="self-start text-[15px] font-extrabold uppercase tracking-[0.12em] text-[#3f5f59]">Family numbers</span>
          <div className="relative h-[150px] w-[210px]" aria-label={`Fact triangle: ${whole} on top, ${a} and ${b} below`} role="img">
            <svg aria-hidden viewBox="0 0 210 150" className="absolute inset-0 h-full w-full"><path d="M105 22 L22 128 L188 128 Z" fill="#f0fdfa" stroke="#0f9f8f" strokeWidth="4" strokeLinejoin="round" /></svg>
            {[[whole, "left-1/2 top-0 -translate-x-1/2"], [a, "bottom-0 left-0"], [b, "bottom-0 right-0"]].map(([value, at], index) => (
              <span key={index} className={`absolute grid h-[48px] min-w-[60px] place-items-center rounded-xl px-1 font-[family-name:var(--font-display)] text-[24px] font-black ${index === 0 ? "bg-[#0f766e] text-white" : "border-2 border-[#0f766e] bg-white text-[#134e4a]"} ${at}`}>{value}</span>
            ))}
          </div>
          <span className="text-center text-[15px] font-bold text-[#3f5f59]">The whole sits on top. Drag copies of the numbers.</span>
          <div className="flex gap-2">
            {[...new Set(family)].map((value) => (
              <DragPiece key={value} label={`${value}. Drag it into a box, or tap to fill the next box`} disabled={full} accepts={(id) => id.startsWith("slot-")} onPlace={(target) => fill(value, target)} className={`${tile} border-[#0f766e] bg-white text-[#134e4a] disabled:opacity-40`}>
                {value}
              </DragPiece>
            ))}
          </div>
        </div>
        <div className="flex flex-col gap-2.5">
          {frames.map((sign, frame) => (
            <div key={frame} data-fact-frame={frame} className="flex flex-wrap items-center gap-2.5 rounded-xl border-2 border-[#cdebe4] bg-white px-3 py-2">
              {[0, 1, 2].map((box) => {
                const value = slots[frame]![box];
                return (
                  <span key={box} className="contents">
                    {box === 1 ? <span className="w-6 text-center text-[30px] font-black text-[#0f2f2a]">{SHOWN[sign]}</span> : null}
                    {box === 2 ? <span className="w-6 text-center text-[30px] font-black text-[#0f2f2a]">=</span> : null}
                    {value === null ? (
                      <span data-drop-target={`slot-${frame}-${box}`} className={`${tile} border-dashed border-[#9fd9cf] bg-[#f8fdfc] text-[#9fd9cf] data-[drag-over]:ring-4 data-[drag-over]:ring-amber-300`}>?</span>
                    ) : (
                      <button type="button" aria-label={`${value}. Tap to take it out`} onClick={() => put([frame, box], null)} className={`${tile} border-[#0f9f8f] bg-[#f0fdfa] text-[#134e4a]`}>{value}</button>
                    )}
                  </span>
                );
              })}
            </div>
          ))}
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-3 rounded-xl bg-[#f0fbf8] px-4 py-3">
        <span aria-live="polite" className="min-w-0 flex-1 text-[18px] font-bold text-[#3f5f59]">
          <span className="font-[family-name:var(--font-display)] text-[22px] font-black text-[#0f2f2a]">{built} of {frames.length} built</span>
          {" · "}{frames.includes("÷") ? `Division facts start with the whole: ${whole}` : frames.includes("-") ? `Take-away facts start with the whole: ${whole}` : ""}
        </span>
        <DragSecondaryButton onClick={() => setSlots(frames.map(() => [null, null, null]))} disabled={!slots.some((row) => row.some((cell) => cell !== null))}>Start again</DragSecondaryButton>
        <DragCheckButton onClick={() => onCheck(slots.map((row, f) => frameSentence(row, frames[f]!)))} disabled={!full} />
      </div>
    </div>
  );
}
