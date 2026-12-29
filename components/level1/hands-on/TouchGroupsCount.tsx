"use client";

import { useState } from "react";
import { TypedAnswerRow } from "@/components/drag/DragTaskKit";
import ArrayRows, { countRow, sayRowTotal } from "@/components/level1/hands-on/ArrayRows";

/**
 * How many altogether? The equal groups are drawn as rows. Touching each row counts on aloud
 * (2, 4, 6), and the answer box opens once every group has been counted. The last running total
 * is the answer, so it is said but not written.
 */
export default function TouchGroupsCount({ groups, perGroup, onSubmit }: { groups: number; perGroup: number; onSubmit: (answer: number) => void }) {
  const size = Array<number>(groups).fill(perGroup);
  const [counted, setCounted] = useState<number[]>(() => size.map(() => 0));
  function touch(row: number) {
    const next = countRow(counted, row);
    setCounted(next);
    sayRowTotal(size, next, row);
  }
  return (
    <div className="flex flex-col gap-3">
      <ArrayRows size={size} filled={size} counted={counted} pile={null} label="Group" hideFinalTotal onTouch={touch} />
      <TypedAnswerRow label="How many altogether?" ready={counted.every(Boolean)} waitingNote="Touch each group to count on. The answer box opens when every group is counted." onSubmit={onSubmit} />
    </div>
  );
}
