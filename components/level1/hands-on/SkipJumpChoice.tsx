"use client";

import { useState } from "react";
import { DragHintBar } from "@/components/drag/DragTaskKit";
import JumpLine from "@/components/ground/hands-on/JumpLine";
import type { JumpPlan } from "@/lib/level1-hands-on";

/**
 * Skip counting by jumping: Numbot stands on the number before the gap and the child drags him one
 * jump (or taps the mark). Where he lands is the answer, and it is marked straight away.
 */
export default function SkipJumpChoice({ plan, onAnswer }: { plan: JumpPlan; onAnswer: (value: number) => void }) {
  const [path, setPath] = useState([plan.start]);
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap gap-2">
        <span className="rounded-full bg-[#0f766e] px-3 py-1 text-[16px] font-extrabold text-white">Jump size: {plan.step}</span>
        <span className="rounded-full border-2 border-[#99f6e4] px-3 py-1 text-[16px] font-extrabold text-[#0f766e]">Count by {plan.step}s</span>
      </div>
      <JumpLine
        lo={plan.lo}
        hi={plan.hi}
        tick={plan.tick}
        path={path}
        labels={plan.labels}
        canLand={() => path.length === 1}
        onLand={(value) => { setPath([...path, value]); onAnswer(value); }}
      />
      <DragHintBar>Drag Numbot one jump, or tap the mark he should land on.</DragHintBar>
    </div>
  );
}
