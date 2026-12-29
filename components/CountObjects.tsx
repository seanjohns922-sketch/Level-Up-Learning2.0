"use client";

import { useMemo, useState } from "react";
import { TypedAnswerRow } from "@/components/drag/DragTaskKit";
import { TouchCountChip, TouchCountToken, useTouchCount } from "@/components/ground/hands-on/TouchCount";

type CountConfig = { min?: number; max?: number };

function randInt(min: number, max: number) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function makeLayout(max: number) {
  if (max <= 20) return { cols: 5, rows: 4, dotSize: 18, gap: 10 };
  if (max <= 30) return { cols: 6, rows: 5, dotSize: 16, gap: 10 };
  return { cols: 10, rows: 5, dotSize: 14, gap: 9 };
}

/** "How many counters?": touch each counter once to count it, then type how many. */
export default function CountObjects({
  config,
  onComplete,
  onWrong,
}: {
  config?: CountConfig;
  onComplete?: () => void;
  onWrong?: (studentAnswer?: string, correctAnswer?: string) => void;
}) {
  const min = config?.min ?? 5;
  const max = config?.max ?? 50;
  const [count] = useState(() => randInt(min, max));
  const layout = useMemo(() => makeLayout(max), [max]);
  const counter = useTouchCount();

  return (
    <div className="w-full">
      <div className="rounded-lg border bg-white p-5 mb-4">
        <div className="text-2xl sm:text-3xl font-extrabold text-slate-900">
          How many counters?
        </div>
      </div>

      <div className="rounded-lg border bg-white p-5 mb-4">
        <div className="mb-2 flex min-h-10 justify-end"><TouchCountChip counter={counter} /></div>
        <div className="mx-auto grid w-fit gap-x-1 gap-y-2" style={{ gridTemplateColumns: `repeat(${layout.cols}, auto)` }}>
          {Array.from({ length: count }, (_, i) => <TouchCountToken key={i} objectType="dots" index={i} counter={counter} size="sm" />)}
        </div>

        <div className="mt-4 text-sm text-slate-500">
          Touch each counter to count it. Grouping in 5s or 10s helps.
        </div>
      </div>

      <TypedAnswerRow label="How many counters?" ready waitingNote="" onSubmit={(n) => {
        if (n === count) setTimeout(() => onComplete?.(), 450);
        else onWrong?.(String(n), String(count));
      }} />
    </div>
  );
}
