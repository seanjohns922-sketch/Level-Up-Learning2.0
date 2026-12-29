"use client";

import { TypedAnswerRow } from "@/components/drag/DragTaskKit";
import { singularNoun } from "@/data/activities/year1/number-words";
import { StaticDotRow } from "@/components/StaticDots";

export default function HowManyGroupsStory({
  total,
  perGroup,
  itemLabel,
  containerLabel,
  answer,
  onCorrect,
  onWrong,
}: {
  total: number;
  perGroup: number;
  itemLabel: string;
  containerLabel: string;
  answer: string;
  onCorrect?: () => void;
  onWrong?: (studentAnswer?: string) => void;
}) {
  return (
    <div className="rounded-lg border border-slate-200 bg-white p-5">
      <div className="text-lg font-extrabold text-slate-900 mb-3">
        {total} {itemLabel}. {perGroup} in each {singularNoun(containerLabel)}. How many {containerLabel}?
      </div>
      <div className="rounded-lg border border-slate-200 bg-slate-50 p-4 mb-3">
        <div className="text-xs font-bold text-slate-600 mb-2">One group</div>
        <StaticDotRow count={perGroup} dotSize={18} gap={6} />
        <div className="mt-3 text-xs font-bold text-slate-600 mb-2">All items</div>
        <StaticDotRow count={total} dotSize={18} gap={6} />
      </div>
      <TypedAnswerRow label="How many groups?" ready waitingNote="" onSubmit={(n) => (String(n) === answer ? onCorrect?.() : onWrong?.(String(n)))} />
    </div>
  );
}
