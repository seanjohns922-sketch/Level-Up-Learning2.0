"use client";

import { useState } from "react";
import DragPiece from "@/components/drag/DragPiece";
import { DragHintBar } from "@/components/drag/DragTaskKit";
import ResponseRow from "@/components/level3/hands-on/ResponseRow";
import type { Level3HandsOn } from "@/lib/level3-hands-on";
import { speak } from "@/lib/speak";

const show = (value: number) => value.toLocaleString("en-AU");
/** Height of the hill (as a share of the drawing) at a point across it: highest in the middle. */
const hillY = (share: number) => 78 - 62 * Math.sin(Math.PI * share);

/**
 * Roll down the hill (Level 3 Week 2, the Level 2 roll to the nearest ten grown to hundreds): the
 * number sits between the two hundreds either side of it, on a hill whose top is the halfway
 * number. The child drags the number onto the hill (or taps it); it lands at its spot and rolls
 * down to the nearer hundred (a number on the top rolls on up). The answer then wakes up, typed or
 * chosen as the lesson always asked.
 */
export default function RollHill({ plan, onCorrect, onWrong }: {
  plan: Extract<Level3HandsOn, { kind: "roll" }>;
  onCorrect?: (response?: string) => void;
  onWrong?: (studentAnswer?: string) => void;
}) {
  const [stage, setStage] = useState<"tray" | "landed" | "rolled">("tray");
  const lo = Math.floor(plan.value / plan.unit) * plan.unit;
  const hi = lo + plan.unit;
  const middle = lo + plan.unit / 2;
  const share = (plan.value - lo) / plan.unit;
  const end = plan.value >= middle ? 1 : 0;
  const at = stage === "rolled" ? end : share;

  function drop() {
    if (stage !== "tray") return;
    setStage("landed");
    window.setTimeout(() => {
      setStage("rolled");
      void speak(show(end ? hi : lo));
    }, 700);
  }

  return (
    <div className="flex flex-col gap-3">
      <div data-drop-target={stage === "tray" ? "hill" : undefined} data-roll-hill className="relative h-[230px] rounded-xl border-2 border-[#cdebe4] bg-gradient-to-b from-[#f0fdfa] to-white px-[6%] data-[drag-over]:ring-4 data-[drag-over]:ring-amber-300">
        <svg aria-hidden viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-x-[6%] top-[40px] h-[150px] w-[88%]">
          <path d={`M0 ${hillY(0)} ${Array.from({ length: 21 }, (_, i) => `L${i * 5} ${hillY(i / 20)}`).join(" ")} L100 100 L0 100 Z`} fill="#bbf7d0" stroke="#16a34a" strokeWidth="1.2" vectorEffect="non-scaling-stroke" />
          <line x1="50" y1={hillY(0.5)} x2="50" y2="100" stroke="#16a34a" strokeDasharray="3 3" vectorEffect="non-scaling-stroke" />
        </svg>
        <span className="absolute left-1/2 top-[8px] -translate-x-1/2 rounded-full bg-white px-3 py-1 text-[15px] font-extrabold text-[#166534] shadow-sm">Halfway: {show(middle)}</span>
        {[lo, hi].map((value, index) => (
          <span key={value} className={`absolute bottom-[8px] rounded-full px-3 py-1 font-[family-name:var(--font-display)] text-[20px] font-black ${stage === "rolled" && index === end ? "bg-[#0f766e] text-white" : "bg-white text-[#134e4a] shadow-sm"}`} style={{ left: index ? undefined : "2%", right: index ? "2%" : undefined }}>
            {show(value)}
          </span>
        ))}
        {stage !== "tray" ? (
          <span
            aria-live="polite"
            className="absolute grid h-[46px] min-w-[86px] -translate-x-1/2 -translate-y-full place-items-center rounded-full border-b-4 border-[#c2410c] bg-[#f97316] px-3 font-[family-name:var(--font-display)] text-[20px] font-black text-white transition-all duration-700 ease-in motion-reduce:transition-none"
            style={{ left: `${6 + at * 88}%`, top: 40 + (hillY(at) / 100) * 150 }}
          >
            {show(plan.value)}
          </span>
        ) : null}
      </div>
      <DragHintBar actions={stage === "tray" ? (
        <DragPiece label={`The number ${show(plan.value)}. Drag it onto the hill, or tap to drop it`} accepts={(target) => target === "hill"} onPlace={drop} className="grid h-[52px] min-w-[96px] place-items-center rounded-full border-b-4 border-[#c2410c] bg-[#f97316] px-4 font-[family-name:var(--font-display)] text-[22px] font-black text-white">
          {show(plan.value)}
        </DragPiece>
      ) : null}>
        {stage === "rolled"
          ? `${show(plan.value)} is ${plan.value === middle ? "exactly at" : end ? "past" : "before"} halfway, so it rolls ${end ? "on up" : "back down"} to ${show(end ? hi : lo)}.`
          : `${show(plan.value)} is between ${show(lo)} and ${show(hi)}. Drop it on the hill and watch which way it rolls.`}
      </DragHintBar>
      <ResponseRow response={plan.response} label="Rounded:" maxLength={6} ready={stage === "rolled"} waitingNote="The answer wakes up when the number has rolled." onCorrect={onCorrect} onWrong={onWrong} />
    </div>
  );
}
