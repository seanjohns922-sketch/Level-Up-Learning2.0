"use client";

import { useState } from "react";
import { ChoiceRow, DragTaskCard } from "@/components/drag/DragTaskKit";
import ArrayRows, { sayRowTotal } from "@/components/level1/hands-on/ArrayRows";

/**
 * Build the array: counters are dragged from the pile into the next row (or the pile is tapped).
 * Each full row glows and counts on aloud (2, 4, 6), then the total is chosen.
 */
export default function ArrayBuilder({ rows, cols, options, answer, onCorrect, onWrong }: {
  rows: number;
  cols: number;
  options: string[];
  answer: string;
  onCorrect?: () => void;
  onWrong?: (studentAnswer?: string) => void;
}) {
  const size = Array<number>(rows).fill(cols);
  const [placed, setPlaced] = useState(0);
  const filled = size.map((_, row) => Math.min(cols, Math.max(0, placed - row * cols)));
  const counted = filled.map((count, row) => (count === cols ? row + 1 : 0));
  const total = rows * cols;

  function add() {
    if (placed >= total) return;
    const next = placed + 1;
    setPlaced(next);
    if (next % cols === 0) sayRowTotal(size, size.map((_, row) => ((row + 1) * cols <= next ? row + 1 : 0)), next / cols - 1);
  }

  return (
    <DragTaskCard badge="Array builder" prompt={`Array: ${rows} rows and ${cols} columns. How many dots?`}>
      <ArrayRows size={size} filled={filled} counted={counted} pile={total - placed} onAdd={add} onTake={() => setPlaced(Math.max(0, placed - 1))} />
      <ChoiceRow
        options={options}
        ready={placed === total}
        waitingNote={`Drag a counter into the next row, or tap the pile. Each full row counts on: ${cols}, ${cols * 2}...`}
        onChoose={(option) => (option === answer ? onCorrect?.() : onWrong?.(option))}
      />
    </DragTaskCard>
  );
}
