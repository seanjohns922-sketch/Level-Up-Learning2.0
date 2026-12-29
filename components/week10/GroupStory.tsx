"use client";

import { TypedAnswerRow } from "@/components/drag/DragTaskKit";
import { singularNoun } from "@/data/activities/year1/number-words";
import { StaticDotRow } from "@/components/StaticDots";

export default function GroupStory({
  groups,
  perGroup,
  itemLabel,
  containerLabel,
  answer,
  onCorrect,
  onWrong,
}: {
  groups: number;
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
        {groups} {containerLabel}. Each has {perGroup} {itemLabel}. How many {itemLabel}?
      </div>
      <div className="rounded-lg border border-slate-200 bg-slate-50 p-4 mb-3">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: groups }).map((_, i) => (
            <div key={i} className="rounded-xl border border-slate-200 bg-white p-3">
              <div className="text-xs font-bold text-slate-600 mb-2">
                {singularNoun(containerLabel).replace(/^./, (first) => first.toUpperCase())} {i + 1}
              </div>
              <StaticDotRow count={perGroup} dotSize={18} gap={6} />
            </div>
          ))}
        </div>
      </div>
      <TypedAnswerRow label="How many altogether?" ready waitingNote="" onSubmit={(n) => (String(n) === answer ? onCorrect?.() : onWrong?.(String(n)))} />
    </div>
  );
}
