"use client";

import { useState } from "react";
import { Plus, Minus } from "lucide-react";
import { StaticDotRow } from "@/components/StaticDots";
import { TypedAnswerRow } from "@/components/drag/DragTaskKit";

/**
 * What happened? Before and After rows are shown. The child says whether some were added or taken
 * away, then types how many: the change, which neither row shows.
 */
export default function WhatHappened({
  before,
  after,
  answerOp,
  answer,
  onCorrect,
  onWrong,
}: {
  before: number;
  after: number;
  answerOp: "add" | "subtract";
  /** How many were added or taken away. */
  answer: number;
  onCorrect?: () => void;
  onWrong?: (studentAnswer?: string) => void;
}) {
  const [pickedOp, setPickedOp] = useState<"add" | "subtract" | null>(null);

  function submit(value: number) {
    if (!pickedOp) return;
    if (pickedOp === answerOp && value === answer) onCorrect?.();
    else onWrong?.(`${pickedOp === "add" ? "Added" : "Taken away"} ${value}`);
  }
  const opButton = (op: "add" | "subtract") =>
    `px-4 py-3 rounded-xl border-2 font-extrabold ${pickedOp === op ? "border-teal-600 bg-teal-50 text-teal-900" : "border-slate-200 hover:bg-slate-50"}`;

  return (
    <div className="rounded-lg border border-slate-200 bg-white p-5">
      <div className="text-lg font-extrabold text-slate-900 mb-3">What happened?</div>
      <div className="rounded-lg border border-slate-200 bg-slate-50 p-4 grid gap-3">
        <div>
          <div className="text-xs font-bold text-slate-600 mb-2">Before</div>
          <StaticDotRow count={before} dotSize={20} gap={6} />
        </div>
        <div>
          <div className="text-xs font-bold text-slate-600 mb-2">After</div>
          <StaticDotRow count={after} dotSize={20} gap={6} />
        </div>
      </div>

      <div className="mt-4 grid grid-cols-2 gap-3">
        <button
          type="button"
          aria-pressed={pickedOp === "add"}
          onClick={() => setPickedOp("add")}
          className={opButton("add")}
        >
          <span className="inline-flex items-center gap-1.5"><Plus className="h-5 w-5" /> Added</span>
        </button>
        <button
          type="button"
          aria-pressed={pickedOp === "subtract"}
          onClick={() => setPickedOp("subtract")}
          className={opButton("subtract")}
        >
          <span className="inline-flex items-center gap-1.5"><Minus className="h-5 w-5" /> Taken away</span>
        </button>
      </div>

      <div className="mt-4">
        <TypedAnswerRow
          label={pickedOp === "subtract" ? "How many were taken away?" : pickedOp === "add" ? "How many were added?" : "How many changed?"}
          ready={pickedOp !== null}
          waitingNote="First choose Added or Taken away."
          onSubmit={submit}
        />
      </div>
    </div>
  );
}
