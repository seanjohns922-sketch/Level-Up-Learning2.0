"use client";

import { useState } from "react";
import { ChoiceRow } from "@/components/drag/DragTaskKit";
import ArrayRows, { countRow, sayRowTotal } from "@/components/level1/hands-on/ArrayRows";

/**
 * How many altogether? The equal groups are drawn as rows. Touching each row counts on aloud
 * (2, 4, 6), and the number choices wake up once every group has been counted. The last running
 * total is the answer, so it is said but not written.
 */
export default function TouchGroupsChoice({ groups, perGroup, options, onChoose }: { groups: number; perGroup: number; options: string[]; onChoose: (option: string) => void }) {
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
      <ChoiceRow options={options} ready={counted.every(Boolean)} waitingNote="Touch each group to count on. The numbers wake up when every group is counted." onChoose={onChoose} />
    </div>
  );
}
