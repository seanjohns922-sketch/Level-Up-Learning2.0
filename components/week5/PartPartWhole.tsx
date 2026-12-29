"use client";

import { useState } from "react";
import TwoPartBuild from "@/components/level1/hands-on/TwoPartBuild";

export default function PartPartWhole({
  mode,
  a,
  b,
  whole,
  missing,
  onCorrect,
  onWrong,
}: {
  mode: "missingWhole" | "missingPart" | "build";
  a: number;
  b: number;
  whole: number;
  missing?: "a" | "b";
  onCorrect?: () => void;
  onWrong?: () => void;
}) {
  const [typed, setTyped] = useState("");
  const [showDots, setShowDots] = useState(true);

  if (mode === "build") return <TwoPartBuild badge="Part, part, whole" prompt={`Build the two parts: ${a} and ${b} make ${whole}.`} a={a} b={b} onCorrect={onCorrect} onWrong={onWrong} />;

  const showA = !(mode === "missingPart" && missing === "a");
  const showB = !(mode === "missingPart" && missing === "b");
  const showWhole = mode !== "missingWhole";

  function checkTyped() {
    const n = Number(typed);
    const ok =
      mode === "missingWhole"
        ? n === whole
        : missing === "a"
        ? n === a
        : n === b;
    if (ok) onCorrect?.();
    else onWrong?.();
  }

  return (
    <div className="rounded-lg border border-slate-200 bg-white p-5">
      <div className="text-sm text-slate-600 font-bold mb-2">
        {mode === "missingWhole"
          ? "What is the WHOLE?"
          : mode === "missingPart"
          ? "What is the missing PART?"
          : "Build the two parts with dots."}
      </div>
      <label className="mb-4 inline-flex items-center gap-2 text-sm text-slate-600">
        <input
          type="checkbox"
          checked={showDots}
          onChange={(e) => setShowDots(e.target.checked)}
        />
        Show dot markers
      </label>

      <div className="grid grid-cols-2 gap-4 max-w-xl">
        <div className="rounded-lg border-2 border-slate-200 p-5 text-center">
          <div className="text-xs font-bold text-slate-500 mb-2">Part</div>
          <div className="text-4xl font-black text-slate-900">
            {mode === "missingPart" && missing === "a" ? "?" : a}
          </div>
          {showDots && showA ? (
            <div className="mt-3 flex flex-wrap gap-1 justify-center">
              {Array.from({ length: a }).map((_, i) => (
                <span
                  key={i}
                  className="inline-block h-4 w-4 rounded-full bg-teal-600"
                />
              ))}
            </div>
          ) : null}
        </div>

        <div className="rounded-lg border-2 border-slate-200 p-5 text-center">
          <div className="text-xs font-bold text-slate-500 mb-2">Part</div>
          <div className="text-4xl font-black text-slate-900">
            {mode === "missingPart" && missing === "b" ? "?" : b}
          </div>
          {showDots && showB ? (
            <div className="mt-3 flex flex-wrap gap-1 justify-center">
              {Array.from({ length: b }).map((_, i) => (
                <span
                  key={i}
                  className="inline-block h-4 w-4 rounded-full bg-teal-600"
                />
              ))}
            </div>
          ) : null}
        </div>

        <div className="col-span-2 rounded-lg border-2 border-teal-200 bg-teal-50 p-5 text-center">
          <div className="text-xs font-bold text-teal-700 mb-2">Whole</div>
          <div className="text-5xl font-black text-teal-900">
            {mode === "missingWhole" ? "?" : whole}
          </div>
          {showDots && showWhole ? (
            <div className="mt-3 flex flex-wrap gap-1 justify-center">
              {Array.from({ length: whole }).map((_, i) => (
                <span
                  key={i}
                  className="inline-block h-4 w-4 rounded-full bg-teal-700"
                />
              ))}
            </div>
          ) : null}
        </div>
      </div>

      <div className="mt-6 flex items-center gap-3">
        <input
          value={typed}
          onChange={(e) => setTyped(e.target.value.replace(/[^\d]/g, ""))}
          inputMode="numeric"
          placeholder="Type the missing number"
          className="w-full max-w-xs px-4 py-3 rounded-xl border border-slate-300 text-lg font-bold"
        />
        <button
          onClick={checkTyped}
          className="px-5 py-3 rounded-xl bg-teal-600 text-white font-extrabold hover:bg-teal-700 transition"
          type="button"
        >
          Check
        </button>
      </div>
    </div>
  );
}
