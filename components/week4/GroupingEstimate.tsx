"use client";

import { useState } from "react";
import { ChoiceRow, DragHintBar, DragTaskCard } from "@/components/drag/DragTaskKit";
import BundleTens, { bundleSummary } from "@/components/ground/hands-on/BundleTens";

/**
 * What number is shown? The counters start loose. The child drags (or taps) each one into a
 * ten-frame; full frames close as tens, and the number choices wake up once every counter is in.
 */
export default function GroupingEstimate({
  tensGroups,
  ones,
  options,
  answer,
  onCorrect,
  onWrong,
}: {
  tensGroups: number;
  ones: number;
  options: string[];
  answer: string;
  onCorrect?: () => void;
  onWrong?: (studentAnswer?: string) => void;
}) {
  const total = tensGroups * 10 + ones;
  const [placed, setPlaced] = useState(0);
  const left = total - placed;

  return (
    <DragTaskCard badge="Fast grouping" prompt="Put the counters into tens. What number is shown?">
      <BundleTens placed={placed} loose={left} max={total} onAdd={() => setPlaced(Math.min(total, placed + 1))} onTake={() => setPlaced(Math.max(0, placed - 1))} />
      <DragHintBar>
        <span className="font-[family-name:var(--font-display)] text-[24px] font-black text-[#0f2f2a]">{bundleSummary(placed)}</span>
        {left ? <span> · {left} left to bundle</span> : null}
      </DragHintBar>
      <ChoiceRow
        options={options}
        ready={left === 0}
        waitingNote="Drag or tap each counter into a ten. The numbers wake up when they are all in."
        onChoose={(option) => (option === answer ? onCorrect?.() : onWrong?.(option))}
      />
    </DragTaskCard>
  );
}
