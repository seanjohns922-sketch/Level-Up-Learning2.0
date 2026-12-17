"use client";

import { useState } from "react";
import { DragCheckButton, DragHintBar, DragSecondaryButton, DragTaskCard } from "@/components/drag/DragTaskKit";
import SplitBlocksBoard from "@/components/placevalue/SplitBlocksBoard";
import { startSplit, valueOf } from "@/lib/split-blocks";

/**
 * Split a 2-digit number into two parts. The number starts built with tens and ones; the child
 * drags pieces into Part 1 and Part 2 (breaking a ten into ones when they want), then presses Done.
 * Any split whose parts add back to the number is right.
 */
export default function SplitStepper({
  target,
  onCorrect,
  onWrong,
}: {
  target: number;
  max?: number;
  onCorrect?: () => void;
  onWrong?: (studentAnswer?: string | number | null, correctAnswer?: string | null) => void;
}) {
  const [state, setState] = useState(() => startSplit(target));
  const a = valueOf(state.part1);
  const b = valueOf(state.part2);

  function done() {
    if (a + b === target) onCorrect?.();
    else onWrong?.(`${a} + ${b}`, `${Math.floor(target / 10) * 10} + ${target % 10}`);
  }

  return (
    <DragTaskCard badge="Split" prompt={`Split ${target} into two parts.`}>
      <SplitBlocksBoard target={target} state={state} onChange={setState} />
      <DragHintBar
        actions={<>
          <DragSecondaryButton onClick={() => setState(startSplit(target))} disabled={a + b === 0}>Start again</DragSecondaryButton>
          <DragCheckButton onClick={done} disabled={a + b === 0} label="Done" />
        </>}
      >
        Drag tens and ones into the two parts. Tap a ten to break it into 10 ones.
      </DragHintBar>
    </DragTaskCard>
  );
}
