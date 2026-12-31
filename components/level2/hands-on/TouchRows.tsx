"use client";

import { useEffect, useState } from "react";
import ArrayRows, { countRow, sayRowTotal } from "@/components/level1/hands-on/ArrayRows";

/**
 * Equal groups drawn as rows (Level 1's array rows): touching each row counts on aloud (10, 20,
 * 30) and shows the running total beside it, so a 10 by 10 array is ten touches, not 100 dots.
 * The last total is the answer, so it shows as "?" and is not said (L2-NN-02).
 */
export default function TouchRows({ rows, perRow, label, onReady }: { rows: number; perRow: number; label: "Group" | "Row"; onReady: (ready: boolean) => void }) {
  const size = Array<number>(rows).fill(perRow);
  const [counted, setCounted] = useState<number[]>(() => size.map(() => 0));
  const ready = counted.every(Boolean);
  useEffect(() => onReady(ready), [ready, onReady]);
  function touch(row: number) {
    const next = countRow(counted, row);
    setCounted(next);
    sayRowTotal(size, next, row, true);
  }
  // Five groups or more sit in two columns, counters a little smaller, so Check stays on an iPad screen.
  // An array stays one block of rows (ten rows of 10 must not read as five rows of 20): a tall one
  // draws smaller counters, and its card sets the answer beside it (arrayBesideAnswer).
  const twoColumns = label === "Group" && rows >= 5;
  const tall = arrayBesideAnswer({ rows, label });
  const slot = tall ? 28 : twoColumns ? 40 : 46;
  return <ArrayRows size={size} filled={size} counted={counted} pile={null} label={label} hideFinalTotal finalMark="?" slot={slot} twoColumns={twoColumns} dense={tall} onTouch={touch} />;
}

/** A tall array (more than five rows) is drawn as one block with the answer beside it, so it fits an iPad screen. */
export const arrayBesideAnswer = ({ rows, label }: { rows: number; label: "Group" | "Row" }) => label === "Row" && rows > 5;
