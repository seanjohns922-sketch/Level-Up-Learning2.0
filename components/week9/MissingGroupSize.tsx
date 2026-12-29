"use client";

import { TypedAnswerRow } from "@/components/drag/DragTaskKit";
import { ClickableDotRow } from "@/components/ClickableDots";

export default function MissingGroupSize({
  total,
  groups,
  answer,
  onCorrect,
  onWrong,
}: {
  total: number;
  groups: number;
  answer: number;
  onCorrect?: () => void;
  onWrong?: (studentAnswer?: string) => void;
}) {
  return (
    <div className="rounded-lg border border-slate-200 bg-white p-5">
      <div className="text-lg font-extrabold text-slate-900 mb-3">
        {total} shared into {groups} groups.
      </div>
      <div className="text-sm font-bold text-slate-600 mb-3">
        Each group has ___
      </div>
      <div className="text-xs text-slate-500 mb-3">
        {total} ÷ {groups} = ?
      </div>
      <div className="rounded-lg border border-slate-200 bg-slate-50 p-4 mb-4">
        <div className="text-xs font-bold text-slate-600 mb-2">Total counters</div>
        <ClickableDotRow count={total} dotSize={16} gap={6} />
        <div className="grid md:grid-cols-3 gap-3 mt-3">
          {Array.from({ length: groups }).map((_, i) => (
            <div key={i} className="rounded-xl border border-slate-200 bg-white p-3 text-center">
              <div className="text-xs font-bold text-slate-500 mb-2">Group {i + 1}</div>
              <div className="text-xl font-black text-slate-700">?</div>
            </div>
          ))}
        </div>
      </div>
      <TypedAnswerRow label="Each group has" ready waitingNote="" onSubmit={(n) => (n === answer ? onCorrect?.() : onWrong?.(String(n)))} />
    </div>
  );
}
