"use client";

import { singularNoun } from "@/data/activities/year1/number-words";
import { StaticDotRow } from "@/components/StaticDots";

export default function HowManyGroupsStory({
  total,
  perGroup,
  itemLabel,
  containerLabel,
  options,
  answer,
  onCorrect,
  onWrong,
}: {
  total: number;
  perGroup: number;
  itemLabel: string;
  containerLabel: string;
  options: string[];
  answer: string;
  onCorrect?: () => void;
  onWrong?: () => void;
}) {
  function choose(opt: string) {
    if (opt === answer) onCorrect?.();
    else onWrong?.();
  }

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
      <div className="grid gap-2">
        {options.map((opt, i) => (
          <button
            key={`${opt}-${i}`}
            type="button"
            onClick={() => choose(opt)}
            className="w-full text-left px-4 py-3 rounded-xl border border-slate-200 hover:bg-slate-50 font-bold"
          >
            {opt}
          </button>
        ))}
      </div>
    </div>
  );
}
