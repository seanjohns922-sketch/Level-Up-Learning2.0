"use client";

import { TypedAnswerRow } from "@/components/drag/DragTaskKit";

export default function SubtractBar({
  total,
  remove,
  onCorrect,
  onWrong,
}: {
  total: number;
  remove: number;
  onCorrect?: () => void;
  onWrong?: (studentAnswer?: string) => void;
}) {
  const answer = total - remove;
  const showFullLabels = total <= 12;

  const segments = Array.from({ length: total });

  return (
    <div className="rounded-lg border border-slate-200 bg-white p-5">
      <div className="text-3xl font-black text-slate-900 text-center mb-3">
        {total} - {remove}
      </div>
      <div className="grid gap-1" style={{ gridTemplateColumns: `repeat(${total}, minmax(0, 1fr))` }}>
        {segments.map((_, i) => (
          <div
            key={i}
            className={[
              "h-5 rounded-full border border-slate-200",
              i < remove ? "bg-rose-200" : "bg-slate-50",
            ].join(" ")}
          />
        ))}
      </div>
      <div className="mt-2 text-xs text-slate-500">
        Shaded part is taken away.
      </div>
      <div className="mt-3">
        {showFullLabels ? (
          <div
            className="grid text-[11px] text-slate-500"
            style={{ gridTemplateColumns: `repeat(${total}, minmax(0, 1fr))` }}
          >
            {Array.from({ length: total }).map((_, i) => (
              <div
                key={i}
                className="text-center"
              >
                {i + 1}
              </div>
            ))}
          </div>
        ) : (
          <div className="flex justify-between text-[11px] text-slate-500">
            <span>0</span>
            <span>{Math.round(total / 2)}</span>
            <span>{total}</span>
          </div>
        )}
      </div>

      <div className="mt-6">
        <TypedAnswerRow label="How many are left?" ready waitingNote="" onSubmit={(n) => (n === answer ? onCorrect?.() : onWrong?.(String(n)))} />
      </div>
    </div>
  );
}
