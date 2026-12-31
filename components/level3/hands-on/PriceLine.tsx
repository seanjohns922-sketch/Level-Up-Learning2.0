"use client";

import { useState } from "react";
import DragPiece from "@/components/drag/DragPiece";
import { DragSecondaryButton } from "@/components/drag/DragTaskKit";
import ResponseRow from "@/components/level3/hands-on/ResponseRow";
import type { Level3HandsOn } from "@/lib/level3-hands-on";
import { toCents } from "@/lib/money-pieces";
import { speak } from "@/lib/speak";

const dollars = (cents: number) => `$${(cents / 100).toFixed(2)}`;
const OPERATIONS = [["+", "+ Add"], ["-", "− Take away"], ["x", "× Multiply"]] as const;

/**
 * The price line (Level 3 Week 9 Lesson 3): equal prices skip-count along a money line. The child
 * picks the number sentence as before, then drags one price jump per item onto the line (or taps
 * the jump): each landing is labelled in dollars and cents and said aloud ($3.00, $6.00, $9.00).
 * The total is then chosen as the lesson always asked.
 */
export default function PriceLine({ plan, onCorrect, onWrong }: {
  plan: Extract<Level3HandsOn, { kind: "priceLine" }>;
  onCorrect?: (response?: string) => void;
  onWrong?: (studentAnswer?: string) => void;
}) {
  const [operation, setOperation] = useState<string | null>(null);
  const [jumps, setJumps] = useState(0);
  const price = toCents(plan.price);
  const ready = jumps === plan.quantity;
  const open = operation === "x";
  const x = (cents: number) => 4 + (cents / (price * plan.quantity)) * 92;

  function jump() {
    if (!open || ready) return;
    setJumps(jumps + 1);
    // The last landing is the total the child types, so it is never said or printed.
    if (jumps + 1 < plan.quantity) void speak(dollars(price * (jumps + 1)));
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-3">
        <span className="text-[14px] font-extrabold uppercase tracking-[0.1em] text-[#0f766e]">1 · Number sentence</span>
        {OPERATIONS.map(([sign, shown]) => (
          <button key={sign} type="button" data-operation={sign} aria-pressed={operation === sign} onClick={() => setOperation(sign)}
            className={`min-h-[56px] rounded-xl border-2 border-b-[5px] px-5 font-[family-name:var(--font-display)] text-[22px] font-black ${operation === sign ? "border-[#0f766e] bg-[#0f766e] text-white" : "border-[#0f766e] bg-white text-[#134e4a]"}`}>
            {shown}
          </button>
        ))}
        <span aria-live="polite" className={`min-w-[200px] flex-1 text-[17px] font-bold ${operation && !open ? "text-[#b45309]" : "text-[#3f5f59]"}`}>
          {operation === null ? `${plan.quantity} ${plan.item}s at ${dollars(price)} each.` : open ? "Equal prices: jump the price once for each one you buy." : "Try again. The same price is paid again and again."}
        </span>
      </div>
      <div data-drop-target={open && !ready ? "price-line" : undefined} data-price-line className={`relative h-[170px] rounded-xl border-2 border-[#cdebe4] bg-[#f8fdfc] data-[drag-over]:ring-4 data-[drag-over]:ring-amber-300 ${open ? "" : "opacity-55"}`}>
        <svg aria-hidden className="absolute inset-x-0 top-0 h-[120px] w-full overflow-visible" viewBox="0 0 100 120" preserveAspectRatio="none">
          {Array.from({ length: jumps }, (_, index) => (
            <path key={index} d={`M${x(price * index)} 100 Q${x(price * (index + 0.5))} 30 ${x(price * (index + 1))} 100`} fill="none" stroke="#0f9f8f" strokeWidth="3.5" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
          ))}
        </svg>
        <div className="absolute inset-x-[2%] top-[98px] h-[5px] rounded-full bg-[#134e4a]" />
        {Array.from({ length: jumps + 1 }, (_, index) => (
          <div key={index} className="absolute top-[90px] flex -translate-x-1/2 flex-col items-center" style={{ left: `${x(price * index)}%` }}>
            <span className={`h-[20px] w-[20px] rounded-full border-[3px] border-[#0f766e] ${index ? "bg-[#ccfbf1]" : "bg-white"}`} />
            <span className={`mt-1 font-[family-name:var(--font-display)] font-black ${index % 2 && plan.quantity > 6 ? "translate-y-5" : ""} ${index === jumps && index ? "text-[18px] text-[#c2410c]" : "text-[15px] text-[#134e4a]"}`}>{index === plan.quantity ? "?" : dollars(price * index)}</span>
          </div>
        ))}
      </div>
      <div className="flex flex-wrap items-center gap-3 rounded-xl bg-[#f0fbf8] px-4 py-3">
        <span className="text-[14px] font-extrabold uppercase tracking-[0.1em] text-[#0f766e]">2 · Jump</span>
        <DragPiece label={`One ${plan.item}, ${dollars(price)}. Drag it onto the price line, or tap to jump`} accepts={(target) => target === "price-line"} disabled={!open || ready} onPlace={jump}
          className="grid h-[58px] min-w-[110px] place-items-center rounded-xl border-2 border-b-[5px] border-[#0f766e] bg-[#14b8a6] px-3 font-[family-name:var(--font-display)] text-[22px] font-black text-white disabled:opacity-40">
          +{dollars(price)}
        </DragPiece>
        <span aria-live="polite" className="min-w-[200px] flex-1 text-[18px] font-bold text-[#134e4a]">
          {jumps ? `${jumps} ${plan.item}${jumps === 1 ? "" : "s"}${ready ? ". What is the total?" : `: ${dollars(price * jumps)}`}` : `One jump for each ${plan.item}.`}
          {!ready && open ? <span className="text-[#3f5f59]"> · {plan.quantity - jumps} more</span> : null}
        </span>
        <DragSecondaryButton onClick={() => setJumps(Math.max(0, jumps - 1))} disabled={!jumps}>Take back</DragSecondaryButton>
      </div>
      <ResponseRow response={plan.response} label="Total:" cents ready={ready} waitingNote="The answers wake up when every item is on the line." onCorrect={onCorrect} onWrong={onWrong} />
    </div>
  );
}
