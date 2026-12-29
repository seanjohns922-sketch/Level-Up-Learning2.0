"use client";

import { TypedAnswerRow } from "@/components/drag/DragTaskKit";
export default function BarGroupModel({
  groups,
  perGroup,
  answer,
  onCorrect,
  onWrong,
}: {
  groups: number;
  perGroup: number;
  answer: string;
  onCorrect?: () => void;
  onWrong?: (studentAnswer?: string) => void;
}) {
  return (
    <div className="rounded-lg border border-slate-200 bg-white p-5">
      <div className="text-lg font-extrabold text-slate-900 mb-3">
        Bar model: How many altogether?
      </div>
      <div className="rounded-lg border border-slate-200 bg-slate-50 p-4 mb-3">
        {/* The unknown whole on top; below it, one equal bar part for each group. */}
        <div className="mb-2 grid h-9 place-items-center rounded-lg bg-amber-300 text-lg font-black text-amber-950">?</div>
        <div className="flex gap-1">
          {Array.from({ length: groups }).map((_, i) => (
            <div key={i} className="grid h-9 flex-1 place-items-center rounded-lg bg-teal-200 text-lg font-black text-teal-950">
              {perGroup}
            </div>
          ))}
        </div>
        <div className="mt-2 text-xs text-slate-500">
          {Array.from({ length: groups }).map(() => perGroup).join(" + ")}
        </div>
      </div>

      <TypedAnswerRow label="How many altogether?" ready waitingNote="" onSubmit={(n) => (String(n) === answer ? onCorrect?.() : onWrong?.(String(n)))} />
    </div>
  );
}
