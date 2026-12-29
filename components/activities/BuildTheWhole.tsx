"use client";

import { useState } from "react";
import type { BuildTheWholeQuestion } from "@/data/activities/year2/lessonEngine";
import ReadAloudBtn from "@/components/ReadAloudBtn";
import CopyThePart from "@/components/level3/hands-on/CopyThePart";

function WholeBar({ parts, activeParts }: { parts: number; activeParts: number }) {
  return (
    <div className="grid gap-2" style={{ gridTemplateColumns: `repeat(${parts}, minmax(0, 1fr))` }}>
      {Array.from({ length: parts }).map((_, index) => (
        <div
          key={index}
          className={[
            "h-16 rounded-xl border-2",
            index < activeParts ? "border-amber-500 bg-amber-300" : "border-slate-300 bg-slate-100",
          ].join(" ")}
        />
      ))}
    </div>
  );
}

function PartCard({ label }: { label: string }) {
  return (
    <div className="rounded-2xl border border-amber-200 bg-white p-4 shadow-sm">
      <div className="text-xs font-bold uppercase tracking-wide text-amber-700">Given Part</div>
      <div className="mt-3 grid gap-2">
        <div className="h-16 rounded-xl border-2 border-amber-500 bg-amber-300" />
      </div>
      <div className="mt-3 inline-flex rounded-full bg-amber-100 px-3 py-1 text-sm font-black text-amber-900">
        {label}
      </div>
    </div>
  );
}

export default function BuildTheWhole({
  questionData,
  onCorrect,
  onWrong,
}: {
  questionData: BuildTheWholeQuestion;
  onCorrect?: () => void;
  onWrong?: (studentAnswer?: string) => void;
}) {
  const [pickedId, setPickedId] = useState<string | null>(null);

  // Building the whole, or finding it from what one part is worth: copy the part along a whole strip.
  if ((questionData.mode === "build_whole" || questionData.mode === "fill_total") && typeof questionData.answer === "number") {
    return (
      <CopyThePart
        prompt={questionData.prompt}
        denominator={questionData.denominator}
        fractionLabel={questionData.fractionLabel}
        unitValue={questionData.mode === "fill_total" ? questionData.unitValue : undefined}
        answer={questionData.answer}
        choices={questionData.mode === "fill_total" ? questionData.options?.flatMap((option) => (option.total === undefined ? [] : [option.total])) : undefined}
        onCorrect={onCorrect}
        onWrong={onWrong}
      />
    );
  }

  return (
    <div className="rounded-3xl border border-gray-200 bg-white p-6 shadow-sm">
      <div className="flex items-center gap-2">
        <h2 className="text-2xl font-black text-gray-900">{questionData.prompt}</h2>
        <ReadAloudBtn text={questionData.prompt} />
      </div>
      <p className="mt-2 text-sm text-slate-600">Use the part to work out the whole.</p>

      {questionData.mode === "pick_whole" ? (
        <div className="mt-6">
          <div className="rounded-2xl border border-amber-100 bg-amber-50 p-4">
            <div className="text-xs font-bold uppercase tracking-wide text-amber-700">Given Part</div>
            <p className="mt-2 text-sm font-medium text-slate-700">
              This one part is {questionData.fractionLabel}.
            </p>
            <div className="mt-4 max-w-xs">
              <PartCard label={questionData.fractionLabel} />
            </div>
          </div>

          <div className="mt-6">
            <div className="text-xs font-bold uppercase tracking-wide text-slate-500">Answer Choices</div>
            <div className="mt-3 grid gap-4 sm:grid-cols-3">
              {questionData.options?.map((option) => (
                <button
                  key={option.id}
                  type="button"
                  onClick={() => setPickedId(option.id)}
                  className={[
                    "rounded-2xl border p-4 text-left transition",
                    pickedId === option.id ? "border-amber-400 bg-amber-50" : "border-gray-200 bg-slate-50",
                  ].join(" ")}
                >
                  <div className="mb-3 text-sm font-bold text-slate-600">
                    {option.parts} equal parts
                  </div>
                  <WholeBar parts={option.parts} activeParts={option.parts} />
                </button>
              ))}
            </div>
          </div>

          <button
            type="button"
            onClick={() => (pickedId === questionData.correctOptionId ? onCorrect?.() : onWrong?.(pickedId ?? undefined))}
            disabled={!pickedId}
            className="mt-4 w-full rounded-2xl bg-amber-500 px-5 py-3 font-black text-white hover:bg-amber-600 disabled:opacity-40"
          >
            Check whole
          </button>
        </div>
      ) : null}
    </div>
  );
}
