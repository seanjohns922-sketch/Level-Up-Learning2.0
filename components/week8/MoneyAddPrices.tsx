"use client";

import { Volume2 } from "lucide-react";
import { TypedAnswerRow } from "@/components/drag/DragTaskKit";
import { renderCoins } from "@/components/week7/moneyAssets";
import { speak } from "@/lib/speak";
import { shopItem } from "@/lib/level1-answer";

export default function MoneyAddPrices({
  itemA,
  itemB,
  priceA,
  priceB,
  answer,
  onCorrect,
  onWrong,
}: {
  itemA: string;
  itemB: string;
  priceA: number;
  priceB: number;
  answer: number;
  onCorrect?: () => void;
  onWrong?: (studentAnswer?: string) => void;
}) {
  const prompt = `You buy ${shopItem(itemA)} for $${priceA} and ${shopItem(itemB)} for $${priceB}. How much altogether?`;

  return (
    <div className="rounded-lg border border-slate-200 bg-white p-5">
      <div className="flex items-start justify-between gap-3 mb-3">
        <div className="text-lg font-extrabold text-slate-900">{prompt}</div>
        <button
          type="button"
          onClick={() => speak(prompt)}
          className="px-3 py-2 rounded-lg border border-slate-200 text-sm font-bold text-slate-700 hover:bg-slate-50"
        >
          <span className="inline-flex items-center gap-1.5"><Volume2 className="h-4 w-4" /> Read</span>
        </button>
      </div>

      <div className="grid md:grid-cols-2 gap-4">
        <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
          <div className="text-xs font-bold text-slate-600 mb-2">{itemA}</div>
          <div className="flex items-center gap-3">
            {renderCoins(priceA)}
            <span className="text-lg font-black">${priceA}</span>
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
          <div className="text-xs font-bold text-slate-600 mb-2">{itemB}</div>
          <div className="flex items-center gap-3">
            {renderCoins(priceB)}
            <span className="text-lg font-black">${priceB}</span>
          </div>
        </div>
      </div>

      <div className="mt-4">
        <TypedAnswerRow label="Total" before="Total: $" ready waitingNote="" onSubmit={(n) => (n === answer ? onCorrect?.() : onWrong?.(`$${n}`))} />
      </div>
    </div>
  );
}
