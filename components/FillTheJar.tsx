"use client";

import { useState } from "react";
import { DragHintBar, DragSecondaryButton, DragTaskCard } from "@/components/drag/DragTaskKit";
import BundleTens, { bundleSummary } from "@/components/ground/hands-on/BundleTens";

type FillJarConfig = {
  minTarget?: number;
  maxTarget?: number;
  rounds?: number;
  increments?: number[];
};

function randInt(min: number, max: number) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

/**
 * Make the number: counters (one at a time, or a whole ten at once) are dragged into the ten-frames.
 * Full frames close as tens, and it is done when the frames hold exactly the target. A whole ten
 * that would go past the target cannot be picked up, so there is no "too high" to undo.
 */
export default function FillTheJar({
  config,
  onComplete,
}: {
  config?: FillJarConfig;
  onComplete?: (summary: { roundsCompleted: number; successes: number; attempts: number }) => void;
}) {
  const [target] = useState(() => randInt(config?.minTarget ?? 10, config?.maxTarget ?? 50));
  const [placed, setPlaced] = useState(0);
  const [moves, setMoves] = useState(0);

  function add(count: 1 | 10) {
    if (placed + count > target) return;
    const next = placed + count;
    setPlaced(next);
    setMoves(moves + 1);
    if (next === target) setTimeout(() => onComplete?.({ roundsCompleted: 1, successes: 1, attempts: moves + 1 }), 600);
  }

  return (
    <DragTaskCard badge="Make the number" prompt={`Make ${target} in the ten-frames.`}>
      <BundleTens placed={placed} supply max={target} onAdd={add} onTake={() => setPlaced(Math.max(0, placed - 1))} />
      <DragHintBar actions={<DragSecondaryButton onClick={() => setPlaced(0)} disabled={placed === 0 || placed === target}>Start again</DragSecondaryButton>}>
        <span aria-live="polite" className="font-[family-name:var(--font-display)] text-[24px] font-black text-[#0f2f2a]">{placed === target ? `${target}! You made it.` : `${placed} in the frames`}</span>
        <span className="block text-[16px]">{placed ? bundleSummary(placed) : "Drag a counter or a whole ten into the frames, or tap one."}</span>
      </DragHintBar>
    </DragTaskCard>
  );
}
