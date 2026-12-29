"use client";

import { TypedAnswerRow } from "@/components/drag/DragTaskKit";

export default function SubtractMissingPart({
  total,
  part,
  onCorrect,
  onWrong,
}: {
  total: number;
  part: number;
  onCorrect?: () => void;
  onWrong?: (studentAnswer?: string) => void;
}) {
  const missing = total - part;

  return (
    <div className="rounded-lg border border-slate-200 bg-white p-5">
      <div className="text-3xl font-black text-slate-900 text-center mb-3">
        {total} - {part} = ?
      </div>
      <div className="text-sm font-bold text-slate-600 mb-2">
        Find the missing part.
      </div>
      <div className="grid grid-cols-2 gap-4 max-w-xl">
        <div className="rounded-lg border-2 border-slate-200 p-5 text-center">
          <div className="text-xs font-bold text-slate-500 mb-2">Part</div>
          <div className="text-4xl font-black text-slate-900">{part}</div>
        </div>
        <div className="rounded-lg border-2 border-slate-200 p-5 text-center">
          <div className="text-xs font-bold text-slate-500 mb-2">Part</div>
          <div className="text-4xl font-black text-slate-900">?</div>
        </div>
        <div className="col-span-2 rounded-lg border-2 border-teal-200 bg-teal-50 p-5 text-center">
          <div className="text-xs font-bold text-teal-700 mb-2">Whole</div>
          <div className="text-5xl font-black text-teal-900">{total}</div>
        </div>
      </div>

      <div className="mt-6">
        <TypedAnswerRow label="Missing part" ready waitingNote="" onSubmit={(n) => (n === missing ? onCorrect?.() : onWrong?.(String(n)))} />
      </div>
    </div>
  );
}
