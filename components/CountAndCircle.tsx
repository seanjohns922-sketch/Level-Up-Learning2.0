"use client";

import { useState } from "react";
import { DragCheckButton, DragHintBar, DragSecondaryButton, DragTaskCard } from "@/components/drag/DragTaskKit";
import BundleTens, { bundleSummary } from "@/components/ground/hands-on/BundleTens";

type CountCircleConfig = {
  minTarget?: number;
  maxTarget?: number;
  totalDots?: number;
  rounds?: number;
};

function randInt(min: number, max: number) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

/**
 * Take a number of counters from a loose collection: each one is dragged (or tapped) into a
 * ten-frame, so 13 is gathered as a full ten and 3 more. Check compares what is in the frames.
 */
export default function CountAndCircle({
  config,
  onComplete,
  onWrong,
}: {
  config?: CountCircleConfig;
  onComplete?: () => void;
  onWrong?: (studentAnswer?: string | number | null, correctAnswer?: string | null) => void;
}) {
  const totalDots = config?.totalDots ?? 36;
  const [target] = useState(() => randInt(config?.minTarget ?? 5, Math.min(config?.maxTarget ?? 50, totalDots)));
  const [placed, setPlaced] = useState(0);

  function check() {
    if (placed === target) setTimeout(() => onComplete?.(), 600);
    else onWrong?.(placed, String(target));
  }

  return (
    <DragTaskCard badge="Count out counters" prompt={`Put ${target} counters into the ten-frames.`}>
      <BundleTens placed={placed} loose={totalDots - placed} max={totalDots} onAdd={() => setPlaced(Math.min(totalDots, placed + 1))} onTake={() => setPlaced(Math.max(0, placed - 1))} />
      <DragHintBar actions={<>
        <DragSecondaryButton onClick={() => setPlaced(0)} disabled={placed === 0}>Start again</DragSecondaryButton>
        <DragCheckButton onClick={check} disabled={placed === 0} />
      </>}>
        <span aria-live="polite" className="font-[family-name:var(--font-display)] text-[24px] font-black text-[#0f2f2a]">{placed} in the frames</span>
        <span className="block text-[16px]">{placed ? bundleSummary(placed) : "Drag a counter into a ten-frame, or tap one."}</span>
      </DragHintBar>
    </DragTaskCard>
  );
}
