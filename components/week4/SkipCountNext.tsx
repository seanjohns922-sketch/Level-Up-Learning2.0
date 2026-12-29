"use client";

import { DragTaskCard, TypedAnswerRow } from "@/components/drag/DragTaskKit";

/** "What comes next? 15, 20, 25, __": the skip count so far, then the next number typed. */
export default function SkipCountNext({ sequence, answer, onCorrect, onWrong }: {
  sequence: number[];
  answer: number;
  onCorrect?: () => void;
  onWrong?: (studentAnswer?: string) => void;
}) {
  return (
    <DragTaskCard badge="Skip count" prompt="What comes next?">
      <TypedAnswerRow
        label="Next number"
        before={`${sequence.join(", ")},`}
        ready
        waitingNote=""
        onSubmit={(n) => (n === answer ? onCorrect?.() : onWrong?.(String(n)))}
      />
    </DragTaskCard>
  );
}
