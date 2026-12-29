"use client";

import { Check } from "lucide-react";
import { useMemo, useState } from "react";
import { partitionTwoWaysCards, pickPartitionTarget, type Pair } from "@/data/activities/year1/partition-two-ways";

function shuffle<T>(arr: T[]) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

const label = (p: Pair) => `${p.a} + ${p.b}`;

export default function PartitionTwoWays({
  min = 21,
  max = 99,
  onCorrect,
  onWrong,
}: {
  min?: number;
  max?: number;
  onCorrect?: () => void;
  onWrong?: (studentAnswer?: string | number | null, correctAnswer?: string | null) => void;
}) {
  const target = useMemo(() => pickPartitionTarget(min, max), [min, max]);
  const cards = useMemo(() => partitionTwoWaysCards(target), [target]);
  const options = useMemo(() => shuffle([...cards.right, ...cards.nearMisses]), [cards]);
  const [found, setFound] = useState<Pair[]>([]);
  const [wrong, setWrong] = useState<Pair | null>(null);
  const done = found.length === 2;

  function choose(p: Pair) {
    if (done || wrong || found.includes(p)) return;
    if (p.a + p.b !== target) {
      setWrong(p);
      onWrong?.(label(p), cards.right.map(label).join(" and "));
      return;
    }
    const next = [...found, p];
    setFound(next);
    if (next.length === 2) onCorrect?.();
  }

  return (
    <div className="rounded-lg border border-slate-200 bg-white p-5">
      <div className="mb-2 text-sm text-slate-600">Split two ways</div>
      <div className="mb-1 text-2xl font-extrabold text-slate-900">Find two ways to split {target}</div>
      <div className="mb-4 text-sm font-bold text-slate-600">Tap both cards that make {target}.</div>

      <div className="grid gap-3 sm:grid-cols-2">
        {options.map((p) => {
          const isFound = found.includes(p);
          const isWrong = wrong === p;
          return (
            <button
              key={label(p)}
              type="button"
              onClick={() => choose(p)}
              aria-pressed={isFound}
              className={[
                "w-full rounded-lg border px-4 py-4 text-left text-xl font-bold transition",
                isFound ? "border-green-400 bg-green-50" : isWrong ? "border-red-300 bg-red-50" : "border-slate-200 bg-white hover:bg-slate-50",
              ].join(" ")}
            >
              {label(p)}
            </button>
          );
        })}
      </div>

      <div className="mt-4 text-sm font-bold">
        {done ? (
          <span className="text-green-700"><Check className="inline-block h-4 w-4 align-[-3px]" /> Two ways to make {target}!</span>
        ) : found.length === 1 ? (
          <span className="text-green-700">One way found. Find another way.</span>
        ) : (
          <span className="text-slate-500">Find two ways.</span>
        )}
      </div>
    </div>
  );
}
