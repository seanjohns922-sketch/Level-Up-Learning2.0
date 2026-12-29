"use client";

import { TypedAnswerRow } from "@/components/drag/DragTaskKit";

export default function MentalSubtract({
  strategy,
  total,
  remove,
  answer,
  onCorrect,
  onWrong,
}: {
  strategy: "make10" | "factFamily" | "countUp";
  total: number;
  remove: number;
  answer: number;
  onCorrect?: () => void;
  onWrong?: (studentAnswer?: string) => void;
}) {
  function renderVisual() {
    if (strategy === "make10") {
      const jumpToTen = total - 10;
      const rest = remove - jumpToTen;
      return (
        <div className="mt-4 rounded-lg border border-teal-100 bg-teal-50 p-4">
          <div className="text-xs font-bold text-teal-700 mb-2">
            Make 10 first
          </div>
          <div className="text-sm font-bold text-slate-700">
            1) Take away {jumpToTen} to get to 10
          </div>
          <div className="text-sm font-bold text-slate-700">
            2) Take away the rest ({rest})
          </div>
          <div className="mt-2 text-sm font-bold text-slate-700">
            10 − {rest} = ?
          </div>
        </div>
      );
    }
    if (strategy === "factFamily") {
      return (
        <div className="mt-4 rounded-lg border border-emerald-100 bg-emerald-50 p-4">
          <div className="text-xs font-bold text-emerald-700 mb-2">
            Think addition
          </div>
          <div className="text-sm font-bold text-slate-700">
            {remove} + ? = {total}
          </div>
        </div>
      );
    }
    const toTen = total > 10 && remove < 10 ? 10 - remove : Math.min(2, total - remove);
    const rest = total - (remove + toTen);
    return (
      <div className="mt-4 rounded-lg border border-amber-100 bg-amber-50 p-4">
        <div className="text-xs font-bold text-amber-700 mb-2">
          Count up to the number
        </div>
        <div className="text-sm font-bold text-slate-700">
          Start at {remove} and count up to {total}.
        </div>
        <div className="mt-1 text-sm font-bold text-slate-700">
          {remove} → {remove + toTen} (+{toTen})
        </div>
        <div className="text-sm font-bold text-slate-700">
          {remove + toTen} → {total} (+{rest})
        </div>
        <div className="mt-2 text-sm font-bold text-slate-700">
          {toTen} + {rest} = ?
        </div>
      </div>
    );
  }

  return (
    <div className="rounded-lg border border-slate-200 bg-white p-5">
      <div className="text-3xl font-black text-slate-900 text-center mb-3">
        {total} - {remove}
      </div>
      {renderVisual()}

      <div className="mt-6">
        <TypedAnswerRow label="Answer" before={`${total} − ${remove} =`} ready waitingNote="" onSubmit={(n) => (n === answer ? onCorrect?.() : onWrong?.(String(n)))} />
      </div>
    </div>
  );
}
