"use client";

import { ChoiceRow, DragTaskCard } from "@/components/drag/DragTaskKit";
import ArrayRows, { useArrayBuild } from "@/components/level1/hands-on/ArrayRows";

/**
 * Build the array: counters are dragged from the pile into the next row (or the pile is tapped).
 * Each full row glows and counts on aloud (2, 4, 6), then the total is chosen. The pile size and the
 * last running total are the answer, so neither is written.
 */
export default function ArrayBuilder({ rows, cols, options, answer, onCorrect, onWrong }: {
  rows: number;
  cols: number;
  options: string[];
  answer: string;
  onCorrect?: () => void;
  onWrong?: (studentAnswer?: string) => void;
}) {
  const array = useArrayBuild(rows, cols);

  return (
    <DragTaskCard badge="Array builder" prompt={`Array: ${rows} rows and ${cols} columns. How many dots?`}>
      <ArrayRows {...array.rows} showPileCount={false} hideFinalTotal />
      <ChoiceRow
        options={options}
        ready={array.done}
        waitingNote={`Drag a counter into the next row, or tap the pile. Each full row counts on: ${cols}, ${cols * 2}...`}
        onChoose={(option) => (option === answer ? onCorrect?.() : onWrong?.(option))}
      />
    </DragTaskCard>
  );
}
