"use client";

import { useState } from "react";
import { DragCheckButton, DragHintBar, DragSecondaryButton, DragTaskCard } from "@/components/drag/DragTaskKit";
import TenFrameBuilder, { type CounterPart } from "@/components/ground/hands-on/TenFrameBuilder";

/**
 * Build two parts in a ten-frame with two colours of counter (the Ground ten-frame builder): green
 * counters for the first part, orange for the second. Right when each colour matches its part.
 */
export default function TwoPartBuild({ badge, prompt, a, b, onCorrect, onWrong }: {
  badge: string;
  prompt: string;
  a: number;
  b: number;
  onCorrect?: () => void;
  onWrong?: (studentAnswer?: string) => void;
}) {
  const [cells, setCells] = useState<CounterPart[]>([]);
  const greens = cells.filter((cell) => cell === "a").length;
  const oranges = cells.length - greens;

  function check() {
    if (greens === a && oranges === b) onCorrect?.();
    else onWrong?.(`${greens} and ${oranges}`);
  }

  return (
    <DragTaskCard badge={badge} prompt={prompt}>
      <TenFrameBuilder
        cells={cells}
        parts={["a", "b"]}
        capacity={a + b > 10 ? 20 : 10}
        max={a + b}
        onAdd={(part) => setCells([...cells, part])}
        onRemove={(index) => setCells(cells.filter((_, i) => i !== index))}
      />
      <DragHintBar actions={<>
        <DragSecondaryButton onClick={() => setCells([])} disabled={!cells.length}>Start again</DragSecondaryButton>
        <DragCheckButton onClick={check} disabled={!cells.length} />
      </>}>
        Drag {a} green counters and {b} orange counters into the frame, or tap a pile.
      </DragHintBar>
    </DragTaskCard>
  );
}
