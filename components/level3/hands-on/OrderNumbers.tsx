"use client";

import { useState } from "react";
import { DragCheckButton, DragHintBar, DragSecondaryButton } from "@/components/drag/DragTaskKit";
import { OrderPiece, OrderPodium } from "@/components/drag/OrderPodium";
import type { Level3HandsOn } from "@/lib/level3-hands-on";

const show = (value: number) => value.toLocaleString("en-AU");

/**
 * Order the numbers (Level 3 Week 1 Lesson 3) on the podium from the drag kit: each number card is
 * dragged onto the next step (or tapped to send it there), the last one can be taken back, and the
 * finished podium is checked exactly as the typed order always was.
 */
export default function OrderNumbers({ plan, onCorrect, onWrong }: {
  plan: Extract<Level3HandsOn, { kind: "order" }>;
  onCorrect?: (response?: string) => void;
  onWrong?: (studentAnswer?: string) => void;
}) {
  const [placed, setPlaced] = useState<number[]>([]);
  const left = plan.numbers.filter((value, index) => placed.filter((p) => p === value).length <= plan.numbers.slice(0, index).filter((v) => v === value).length);
  const full = placed.length === plan.numbers.length;
  const correct = [...plan.numbers].sort((a, b) => (plan.ascending ? a - b : b - a));

  function check() {
    const given = placed.map(show).join(" → ");
    if (placed.every((value, index) => value === correct[index])) onCorrect?.(given);
    else onWrong?.(given);
  }

  return (
    <div className="flex flex-col gap-3">
      <OrderPodium count={plan.numbers.length} placed={placed.map(show)} ends={plan.ascending ? ["Smallest", "Largest"] : ["Largest", "Smallest"]} />
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
        {left.map((value, index) => (
          <OrderPiece
            key={`${value}-${index}`}
            handsOn
            label={`The number ${show(value)}. Drag it onto the next step, or tap to send it there`}
            disabled={full}
            onPick={() => setPlaced([...placed, value])}
            className="min-h-[64px] rounded-xl border-2 border-b-[6px] border-[#99f6e4] bg-white px-3 font-[family-name:var(--font-display)] text-[26px] font-black text-[#134e4a]"
            speak={{ text: show(value), className: "-right-2 -top-3" }}
          >
            {show(value)}
          </OrderPiece>
        ))}
      </div>
      <DragHintBar actions={<>
        <DragSecondaryButton onClick={() => setPlaced(placed.slice(0, -1))} disabled={!placed.length}>Take back</DragSecondaryButton>
        <DragCheckButton onClick={check} disabled={!full} />
      </>}>
        Compare the biggest place first. Drag each number onto the next step, {plan.ascending ? "smallest" : "largest"} first.
      </DragHintBar>
    </div>
  );
}
