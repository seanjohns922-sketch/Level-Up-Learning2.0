"use client";

import { useState } from "react";
import { SlimTypedAnswer } from "@/components/drag/SlimTypedAnswer";
import { diceCellValue, type DiceTapPlan } from "@/lib/chance-level5-hands-on";
import { parseTypedNumber } from "@/lib/typed-answers";

const FACES = [1, 2, 3, 4, 5, 6];

/**
 * Tap the outcomes (Chance Hollow Level 5 Week 3 Lesson 1): the 36 cells of the two-dice grid start
 * blank, with the first die down the side and the second across the top. The child taps every cell
 * that makes the target; a tapped cell shows its own total, so a slip is easy to spot. The count is
 * then typed and marked against the task's own answer. Once marked, the right cells light up in a
 * lesson; a weekly quiz (reveal false) never shows them, since its answers can still be changed.
 */
export default function DiceTapGrid({ plan, locked, onAnswer, reveal = true }: { plan: DiceTapPlan; locked: boolean; onAnswer: (typed: string, correct: boolean) => void; reveal?: boolean }) {
  const [tapped, setTapped] = useState<Set<string>>(() => new Set());
  const toggle = (key: string) => {
    if (locked) return;
    setTapped((current) => { const next = new Set(current); if (next.has(key)) next.delete(key); else next.add(key); return next; });
  };
  const word = plan.mode === "sum" ? "total" : "difference";
  return (
    <div className="mb-4 grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_280px]" data-dice-tap={tapped.size}>
      <div className="rounded-xl border border-[#f6d3de] bg-white p-3">
        <div className="mb-1 text-[13px] font-black uppercase tracking-[0.12em] text-[#9d174d]">Tap every pair with a {word} of {plan.target}</div>
        <div className="mb-2 text-[13px] font-bold text-[#6b2a44]">First die down the side, second die across the top.</div>
        <div className="grid gap-1" style={{ gridTemplateColumns: "2.2rem repeat(6, minmax(0, 1fr))" }}>
          <span aria-hidden />
          {FACES.map((b) => <span key={`h${b}`} className="grid h-8 place-items-center rounded-md bg-[#fdf1f4] text-[15px] font-black text-[#3a1022]" aria-hidden>{b}</span>)}
          {FACES.map((a) => [
            <span key={`r${a}`} className="grid place-items-center rounded-md bg-[#fdf1f4] text-[15px] font-black text-[#3a1022]" aria-hidden>{a}</span>,
            ...FACES.map((b) => {
              const key = `${a},${b}`;
              const on = tapped.has(key);
              const value = diceCellValue(plan.mode, a, b);
              const shown = reveal && locked && value === plan.target;
              return (
                <button key={key} type="button" aria-pressed={on} disabled={locked} onClick={() => toggle(key)}
                  aria-label={`First die ${a}, second die ${b}${on ? `, ${word} ${value}, chosen` : ""}`}
                  className={`grid h-10 place-items-center rounded-md border text-[15px] font-black transition-colors ${shown ? "border-[#be185d] bg-[#be185d] text-white" : on ? "border-[#be185d] bg-[#fce7f3] text-[#9d174d]" : "border-[#f0c7d6] bg-white text-transparent hover:bg-[#fdf4f7]"}`}>
                  {on || shown ? value : "·"}
                </button>
              );
            }),
          ])}
        </div>
      </div>
      <SlimTypedAnswer tone="chance" label={`How many ordered pairs have a ${word} of ${plan.target}?`} units={[""]} ready={!locked && tapped.size > 0}
        waitingNote={locked ? "" : "Tap the pairs in the grid first."} placeholder="Count"
        onSubmit={([typed]) => { if (!locked && tapped.size > 0) onAnswer(typed ?? "", parseTypedNumber(typed ?? "") === plan.answer); }} />
    </div>
  );
}
