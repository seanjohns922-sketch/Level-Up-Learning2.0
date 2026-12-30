"use client";

import { useState } from "react";
import ReadAloudBtn from "@/components/ReadAloudBtn";
import OptionReadAloudButton from "@/components/OptionReadAloudButton";
import ChanceVisual from "@/components/chance-hollow/ChanceVisual";
import ChanceShareLine from "@/components/chance-hollow/ChanceShareLine";
import type { PracticeTask } from "@/data/activities/year1/practice-task";
import { useLessonLevel } from "@/lib/level1-look";
import { CHANCE_LINE_STEPS, chanceLineCompareTask, placedRight, redParts, redShare, settleOnLine } from "@/lib/chance-level4-6-hands-on";

const LINE_INSTRUCTION = "Put each spinner on the chance line at its share of red.";

type Task = Extract<PracticeTask, { kind: "chanceCompare" }>;

// Two or three chance tools shown side by side to compare, then a graded choice.
export default function ChanceCompareToolsCard({ task, onCorrect, onWrong }: { task: Task; onCorrect: (response?: string) => void; onWrong: (answer?: string) => void }) {
  const [settled, setSettled] = useState(false);
  const [picked, setPicked] = useState<string | null>(null);
  const onLine = chanceLineCompareTask(useLessonLevel(), task);
  const [placed, setPlaced] = useState<Record<string, number>>({});
  const shares = task.tools.map((tool) => redShare(tool.visual));
  const onTarget = (i: number) => placedRight(placed[String(i)], shares[i]);
  // Level 4: the answers wake once each spinner sits on its share of red on the chance line.
  const asleep = onLine && !task.tools.every((_, i) => onTarget(i));
  const lineHint = !onLine ? null
    : !asleep ? "Both spinners are on the line. Now answer the question."
    : task.tools.some((_, i) => placed[String(i)] !== undefined && !onTarget(i)) ? "Count the red parts again: how many of all the parts are red?"
    : LINE_INSTRUCTION;

  function choose(option: string) {
    if (settled || asleep) return;
    setSettled(true);
    setPicked(option);
    if (option === task.answer) onCorrect(option); else onWrong(option);
  }

  return (
    <div className="chance-compare-task space-y-4">
      <div className="chance-compare-heading flex items-start gap-2">
        <h2 className="text-xl font-extrabold leading-tight text-foreground md:text-2xl">{task.prompt}</h2>
        <ReadAloudBtn text={onLine ? `${task.prompt} ${LINE_INSTRUCTION}` : task.prompt} />
      </div>

      <div className="chance-compare-layout">
        {/* Level 4: the spinners sit beside the chance line, so the answers stay on an iPad screen. */}
        <div className={onLine ? "mb-3 grid items-center gap-3 lg:grid-cols-[auto_minmax(0,1fr)]" : "contents"}>
        {/* Tools side by side */}
        <div className="chance-compare-tools flex flex-wrap items-start justify-center gap-4 rounded-xl border border-[#e4d8f5] bg-[#faf7ff] p-4">
          {task.tools.map((tool, i) => (
            <div key={i} className="chance-compare-tool flex flex-col items-center gap-1">
              <span className="rounded-full bg-[#6d3f9c] px-3 py-1 text-xs font-black uppercase tracking-wide text-white">{tool.label}</span>
              <ChanceVisual visual={tool.visual} />
              {tool.caption ? <span className="text-sm font-bold text-[#3a2f52]">{tool.caption}</span> : null}
            </div>
          ))}
        </div>

        {onLine ? (
          <div className="rounded-xl border border-[#e4d8f5] bg-white p-3" data-chance-compare-line>
            <ChanceShareLine locked={settled} step={1 / CHANCE_LINE_STEPS} settle={settleOnLine}
              ticks={Array.from({ length: CHANCE_LINE_STEPS + 1 }, (_, k) => k / CHANCE_LINE_STEPS)}
              // Year 4 compares chances in words (AC9M4P01); fractions on a 0-1 scale come in Year 6.
              marks={[{ at: 0, label: "Impossible" }, { at: 0.5, label: "Even chance" }, { at: 1, label: "Certain" }]}
              placed={placed} right={(id) => onTarget(Number(id))}
              where={(share) => `${Math.round(share * CHANCE_LINE_STEPS)} of ${CHANCE_LINE_STEPS} steps along`}
              onPlace={(id, share) => setPlaced((current) => (current[id] === share ? current : { ...current, [id]: share }))}
              cards={task.tools.map((tool, i) => ({ id: String(i), label: tool.label, face: (
                <span className="flex flex-col items-center leading-tight">
                  <span className="text-sm font-black text-[#3a2f52]">{tool.label}</span>
                  {onTarget(i) ? <span className="text-[12px] font-black text-emerald-700">{redParts(tool.visual).red} of {redParts(tool.visual).total} red</span> : null}
                </span>
              ) }))} />
            <p className="m-0 mt-1 text-center text-[15px] font-bold text-[#4c3d75]" aria-live="polite" data-chance-line-hint>{lineHint}</p>
          </div>
        ) : null}
        </div>

        {/* Options */}
        <div className="chance-compare-options grid gap-2 sm:grid-cols-2">
          {task.options.map((option) => {
            const isAnswer = option === task.answer;
            const isPicked = option === picked;
            const state = settled && isAnswer ? "border-emerald-400 bg-emerald-50 text-emerald-800" : settled && isPicked ? "border-red-400 bg-red-50 text-red-800" : "border-[#e0d3f2] bg-white text-[#3a2f52] hover:border-[#6d3f9c]";
            return (
              <button key={option} type="button" disabled={settled || asleep} onClick={() => choose(option)} className={`flex items-center justify-between gap-3 rounded-lg border-2 px-4 py-3 text-left font-black transition disabled:cursor-default ${asleep ? "opacity-45" : ""} ${state}`}>
                <span>{option}</span>
                <OptionReadAloudButton text={option} />
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
