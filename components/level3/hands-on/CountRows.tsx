"use client";

import { useState } from "react";
import ArrayRows, { countRow, sayRowTotal } from "@/components/level1/hands-on/ArrayRows";
import ResponseRow from "@/components/level3/hands-on/ResponseRow";
import type { Level3HandsOn } from "@/lib/level3-hands-on";

type Plan = Extract<Level3HandsOn, { kind: "rows" }>;

/**
 * Equal groups and arrays (Level 3 Week 7), the Level 1 way: the groups are drawn as rows and
 * touching each one counts on aloud (8, 16, 24). For "Which repeated addition sentence matches the
 * array?" the sentence builds as the rows are touched (5 + 5). The answer then wakes up, typed or
 * chosen as the lesson always asked.
 */
export default function CountRows({ plan, onCorrect, onWrong }: {
  plan: Plan;
  onCorrect?: (response?: string) => void;
  onWrong?: (studentAnswer?: string) => void;
}) {
  const size = Array<number>(plan.rows).fill(plan.perRow);
  const [counted, setCounted] = useState<number[]>(() => size.map(() => 0));
  const touched = counted.filter(Boolean).length;
  const ready = touched === plan.rows;
  const big = plan.rows * plan.perRow > 30 || plan.perRow > 8;

  function touch(row: number) {
    const next = countRow(counted, row);
    setCounted(next);
    sayRowTotal(size, next, row);
  }

  return (
    <div className="flex flex-col gap-3">
      <ArrayRows size={size} filled={size} counted={counted} pile={null} label={plan.label} slot={big ? 34 : 46} onTouch={touch} />
      {plan.sentence ? (
        <div aria-live="polite" className="rounded-xl bg-[#f0fbf8] px-4 py-2.5 text-center font-[family-name:var(--font-display)] text-[26px] font-black text-[#0f2f2a]">
          {touched ? Array(touched).fill(plan.perRow).join(" + ") : "Touch each row to build the sentence"}
        </div>
      ) : null}
      <ResponseRow
        response={plan.response}
        label={`${plan.rows} groups of ${plan.perRow} =`}
        ready={ready}
        waitingNote={`Touch each ${plan.label.toLowerCase()} to count on. The answer wakes up when every ${plan.label.toLowerCase()} is counted.`}
        onCorrect={onCorrect}
        onWrong={onWrong}
      />
    </div>
  );
}
