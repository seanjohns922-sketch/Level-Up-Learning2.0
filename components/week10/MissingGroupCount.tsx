"use client";

import { TypedAnswerRow } from "@/components/drag/DragTaskKit";
import { StaticDotRow } from "@/components/StaticDots";

export default function MissingGroupCount({
  perGroup,
  total,
  answer,
  onCorrect,
  onWrong,
}: {
  perGroup: number;
  total: number;
  answer: string;
  onCorrect?: () => void;
  onWrong?: (studentAnswer?: string) => void;
}) {
  return (
    <div className="rounded-lg border border-slate-200 bg-white p-5">
      <div className="text-lg font-extrabold text-slate-900 mb-2">
        ___ groups of {perGroup} = {total}
      </div>
      <div className="rounded-lg border border-slate-200 bg-slate-50 p-4 mb-3">
        <div className="text-xs font-bold text-slate-600 mb-2">One group</div>
        <StaticDotRow count={perGroup} dotSize={18} gap={6} />
      </div>
      <TypedAnswerRow label="How many groups?" ready waitingNote="" onSubmit={(n) => (String(n) === answer ? onCorrect?.() : onWrong?.(String(n)))} />
    </div>
  );
}
