"use client";

import { useState } from "react";

export default function BarModelBuilder({
  total,
  part,
  missing,
  options,
  answer,
  onCorrect,
  onWrong,
}: {
  total: number;
  part: number;
  missing: number;
  options: string[];
  answer: number;
  onCorrect?: () => void;
  onWrong?: () => void;
}) {
  const [typed, setTyped] = useState("");

  function choose(opt: string) {
    if (Number(opt) === answer) onCorrect?.();
    else onWrong?.();
  }

  function checkTyped() {
    if (Number(typed) === answer) onCorrect?.();
    else onWrong?.();
  }

  return (
    <div className="rounded-lg border border-slate-200 bg-white p-5">
      <div className="text-lg font-extrabold text-slate-900 mb-3">
        Find the missing part.
      </div>
      <div className="rounded-lg border border-slate-200 bg-slate-50 p-4">
        <div className="text-sm font-bold text-slate-600 mb-2">
          {part} + ? = {total}
        </div>
        {/* The whole on top, the known part and the missing part below, sized to scale. */}
        <div className="mb-2 grid h-9 place-items-center rounded-lg bg-amber-300 text-lg font-black text-amber-950">{total}</div>
        <div className="flex items-center gap-2">
          <div className="grid h-9 flex-1 place-items-center rounded-lg bg-teal-200 text-lg font-black text-teal-950" style={{ flexGrow: part }}>{part}</div>
          <div className="grid h-9 flex-1 place-items-center rounded-lg bg-teal-400 text-lg font-black text-white" style={{ flexGrow: missing }}>?</div>
        </div>
      </div>

      <div className="mt-4 flex items-center gap-3">
        <input
          value={typed}
          onChange={(e) => setTyped(e.target.value.replace(/[^\d]/g, ""))}
          inputMode="numeric"
          placeholder="Type missing part"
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

      <div className="mt-4 grid gap-2">
        {options.map((opt, i) => (
          <button
            key={`${opt}-${i}`}
            onClick={() => choose(opt)}
            className="w-full text-left px-4 py-3 rounded-xl border border-slate-200 hover:bg-slate-50 font-bold"
            type="button"
          >
            {opt}
          </button>
        ))}
      </div>
    </div>
  );
}
