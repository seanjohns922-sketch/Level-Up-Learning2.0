"use client";

import { useState } from "react";
import DragPiece from "@/components/drag/DragPiece";
import { ChoiceRow, DragHintBar, DragSecondaryButton, DragTaskCard, TypedAnswerRow } from "@/components/drag/DragTaskKit";
import { fractionPartWord } from "@/lib/speak";

/** The whole strip is this wide on a laptop or an iPad; a part is an equal share of it. */
const STRIP_PX = 820;

/** One unit-fraction part: a yellow tile labelled 1/d, with its counters when the part stands for a number. */
function PartTile({ label, counters, width }: { label: string; counters: number; width?: number }) {
  return (
    <span
      aria-hidden
      className="flex h-[78px] flex-col items-center justify-center gap-1 rounded-[10px] border-[3px] border-[#b45309] bg-[#fcd34d] font-[family-name:var(--font-display)] text-[24px] font-black leading-none text-[#78350f]"
      style={width ? { width } : undefined}
    >
      {label}
      {counters ? (
        <span className="flex flex-wrap justify-center gap-[3px] px-1">
          {Array.from({ length: counters }, (_, index) => <span key={index} className="block h-4 w-4 rounded-full border-2 border-[#7c2d12] bg-[#fb923c]" />)}
        </span>
      ) : null}
    </span>
  );
}

/**
 * Copy the part (Level 3 Week 11 Lesson 3, Week 12 Lesson 1). The child drags copies of the unit
 * fraction along an empty whole strip (or taps the part to place the next copy). The copies click in
 * edge to edge and the strip counts them ("3 fifths placed: 3/5"); once the strip is full the
 * answer wakes up: type how many parts make the whole, or pick the whole when each part stands for
 * a number. The question and its answer are the lesson's own; only the way to work it out is new.
 */
export default function CopyThePart({ prompt, denominator, fractionLabel, unitValue, answer, choices, onCorrect, onWrong }: {
  prompt: string;
  denominator: number;
  fractionLabel: string;
  /** What one part stands for ("If 1/4 = 4"); each copy then carries that many counters. */
  unitValue?: number;
  answer: number;
  /** The wholes to pick from; without them the number of parts is typed. */
  choices?: number[];
  onCorrect?: () => void;
  onWrong?: (studentAnswer?: string) => void;
}) {
  const [placed, setPlaced] = useState(0);
  const full = placed === denominator;
  const counters = unitValue ?? 0;
  const partWidth = Math.floor(STRIP_PX / denominator) - 4;
  const words = fractionPartWord(denominator, placed !== 1);
  const place = () => setPlaced((count) => Math.min(denominator, count + 1));
  const mark = (value: number) => (value === answer ? onCorrect?.() : onWrong?.(String(value)));

  return (
    <DragTaskCard badge="Build the whole" prompt={prompt}>
      <div className="rounded-[18px] border-2 border-[#cdebe4] bg-gradient-to-b from-[#f0fdfa] to-white px-4 py-4 sm:px-7">
        <div className="mx-auto flex max-w-full flex-col gap-2" style={{ width: STRIP_PX + 8 }}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-[13px] font-extrabold uppercase tracking-[0.12em] text-[#0f766e]">One whole strip</span>
            <span aria-live="polite" className="rounded-full bg-[#0f766e] px-3.5 py-1 text-[16px] font-extrabold text-white">
              {placed ? `${placed} ${words} placed: ${placed}/${denominator}` : "No parts yet"}
            </span>
          </div>
          <div
            data-drop-target={full ? undefined : "strip"}
            data-whole-strip
            className="flex h-[90px] items-center gap-[4px] overflow-hidden rounded-[14px] border-4 border-[#134e4a] bg-[#fbf8ef] p-[2px] data-[drag-over]:ring-4 data-[drag-over]:ring-amber-300"
          >
            {Array.from({ length: placed }, (_, index) => (
              <button
                key={index}
                type="button"
                aria-label={`Part ${index + 1} of the strip.${index === placed - 1 ? " Tap to take it off." : ""}`}
                disabled={index !== placed - 1}
                onClick={() => setPlaced(placed - 1)}
                className="shrink-0 disabled:cursor-default"
              >
                <PartTile label={fractionLabel} counters={counters} width={partWidth} />
              </button>
            ))}
          </div>
          <div className="flex justify-between font-[family-name:var(--font-display)] text-[18px] font-black text-[#134e4a]">
            <span>0</span>
            <span>1 whole</span>
          </div>
        </div>
      </div>
      <DragHintBar actions={<DragSecondaryButton onClick={() => setPlaced(0)} disabled={!placed}>Start again</DragSecondaryButton>}>
        <div className="flex flex-wrap items-center gap-4">
          <span className="text-[14px] font-extrabold uppercase tracking-[0.12em] text-[#0f766e]">This is {fractionLabel}</span>
          <DragPiece
            label={`The part, ${fractionLabel}. Drag a copy onto the strip, or tap to place the next copy.`}
            accepts={(target) => target === "strip"}
            disabled={full}
            onPlace={place}
            className="rounded-[10px] disabled:opacity-40"
          >
            <PartTile label={fractionLabel} counters={counters} width={partWidth} />
          </DragPiece>
          <span className="min-w-[200px] flex-1">
            {full ? (counters ? "The strip is full. Count all the counters." : "The strip is full. Count the parts.") : "Drag copies of the part along the strip. They click edge to edge. Stop when the strip is full."}
          </span>
        </div>
      </DragHintBar>
      {choices ? (
        <ChoiceRow options={choices.map(String)} ready={full} waitingNote="The answers open when the strip is full." onChoose={(option) => mark(Number(option))} />
      ) : (
        <TypedAnswerRow label="Parts in a whole:" ready={full} waitingNote="The answer box opens when the strip is full." onSubmit={mark} />
      )}
    </DragTaskCard>
  );
}
