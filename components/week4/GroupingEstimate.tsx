"use client";

import { useState } from "react";
import { DragHintBar, DragTaskCard, TypedAnswerRow } from "@/components/drag/DragTaskKit";
import BundleTens, { bundleSummary } from "@/components/ground/hands-on/BundleTens";

/**
 * What number is shown? The counters start loose. The child drags (or taps) each one into a
 * ten-frame; full frames close as tens, and the answer box opens once every counter is in. A large
 * collection (70 to 120) starts with some tens already bundled, so only the loose ones are dragged.
 */
export default function GroupingEstimate({
  tensGroups,
  ones,
  readyTens = 0,
  answer,
  onCorrect,
  onWrong,
}: {
  tensGroups: number;
  ones: number;
  readyTens?: number;
  answer: string;
  onCorrect?: () => void;
  onWrong?: (studentAnswer?: string) => void;
}) {
  const total = tensGroups * 10 + ones;
  const start = readyTens * 10;
  const [placed, setPlaced] = useState(start);
  const left = total - placed;

  return (
    <DragTaskCard badge="Bundle and count" prompt={readyTens ? "Some tens are already bundled. Put the loose counters into tens. What number is shown?" : "Put the counters into tens. What number is shown?"}>
      <BundleTens placed={placed} loose={left} max={total} readyTens={readyTens} onAdd={() => setPlaced(Math.min(total, placed + 1))} onTake={() => setPlaced(Math.max(start, placed - 1))} />
      <DragHintBar>
        <span className="font-[family-name:var(--font-display)] text-[24px] font-black text-[#0f2f2a]">{bundleSummary(placed)}</span>
      </DragHintBar>
      <TypedAnswerRow
        label="What number is shown?"
        ready={left === 0}
        waitingNote="Drag or tap each loose counter into a ten. The answer box opens when they are all in."
        onSubmit={(n) => (String(n) === answer ? onCorrect?.() : onWrong?.(String(n)))}
      />
    </DragTaskCard>
  );
}
