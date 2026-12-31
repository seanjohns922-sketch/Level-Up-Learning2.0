"use client";

import { useState } from "react";
import ReadAloudBtn from "@/components/ReadAloudBtn";
import OptionReadAloudButton from "@/components/OptionReadAloudButton";
import ChanceVisual from "@/components/chance-hollow/ChanceVisual";
import ChanceShareLine from "@/components/chance-hollow/ChanceShareLine";
import type { PracticeTask } from "@/data/activities/year1/practice-task";
import { useLessonLevel } from "@/lib/level1-look";
import { CHANCE_LINE_STEPS, chanceLineCompareTask, chanceWord, describeLine, lineOrderRight, redParts, redShare, settleOnLine } from "@/lib/chance-level4-6-hands-on";

const LINE_INSTRUCTION = "Put each spinner on the chance line: the more likely red is, the nearer Certain it goes.";

type Task = Extract<PracticeTask, { kind: "chanceCompare" }>;

// Two or three chance tools shown side by side to compare, then a graded choice.
export default function ChanceCompareToolsCard({ task, onCorrect, onWrong }: { task: Task; onCorrect: (response?: string) => void; onWrong: (answer?: string, correctAnswer?: string) => void }) {
  const [settled, setSettled] = useState(false);
  const [picked, setPicked] = useState<string | null>(null);
  const lessonLevel = useLessonLevel();
  const onLine = chanceLineCompareTask(lessonLevel, task);
  // Level 5 results charts (CH5-20): each chart card is wide enough for its bars to keep their shape.
  const wideCharts = lessonLevel === 5 && task.tools.every((tool) => tool.visual.type === "frequency");
  const [placed, setPlaced] = useState<Record<string, number>>({});
  const [lineRight, setLineRight] = useState(false);
  const shares = task.tools.map((tool) => redShare(tool.visual));
  const labels = task.tools.map((tool) => tool.label);
  const placedShares = task.tools.map((_, i) => placed[String(i)]);
  const allPlaced = placedShares.every((at) => at !== undefined);
  // Level 4 compares chances in words (AC9M4P01): the line is checked once, for the spinners' order and
  // their side of Even chance, never an exact place. The answers wake only after a right line.
  const asleep = onLine && !lineRight;
  const lineHint = !onLine ? null
    : lineRight ? "Both spinners are on the line. Now answer the question."
    : allPlaced ? "When both spinners are where you think, check the line."
    : LINE_INSTRUCTION;

  function checkLine() {
    if (settled || !allPlaced) return;
    if (lineOrderRight(placedShares, shares)) { setLineRight(true); return; }
    setSettled(true);
    onWrong(describeLine(labels, placedShares as number[]), describeLine(labels, shares));
  }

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
            <div key={i} className={`chance-compare-tool flex flex-col items-center gap-1${wideCharts ? " min-w-[15rem] flex-1 basis-[15rem] [&>.chance-visual]:self-stretch" : ""}`}>
              <span className="rounded-full bg-[#6d3f9c] px-3 py-1 text-xs font-black uppercase tracking-wide text-white">{tool.label}</span>
              <ChanceVisual visual={tool.visual} />
              {tool.caption ? <span className="text-sm font-bold text-[#3a2f52]">{tool.caption}</span> : null}
            </div>
          ))}
        </div>

        {onLine ? (
          <div className="rounded-xl border border-[#e4d8f5] bg-white p-3" data-chance-compare-line>
            {/* Year 4 compares chances in words (AC9M4P01); fractions on a 0-1 scale come in Year 6, so the
                line has no steps to count: only Impossible, Even chance and Certain. */}
            <ChanceShareLine locked={settled} step={1 / CHANCE_LINE_STEPS} settle={settleOnLine} ticks={[]}
              marks={[{ at: 0, label: "Impossible" }, { at: 0.5, label: "Even chance" }, { at: 1, label: "Certain" }]}
              placed={placed} right={() => lineRight}
              where={chanceWord}
              onPlace={(id, share) => setPlaced((current) => (current[id] === share ? current : { ...current, [id]: share }))}
              cards={task.tools.map((tool, i) => ({ id: String(i), label: tool.label, face: (
                <span className="flex flex-col items-center leading-tight">
                  <span className="text-sm font-black text-[#3a2f52]">{tool.label}</span>
                  {/* The share of red is shown only once the line has been checked. */}
                  {lineRight || settled ? <span className="text-[12px] font-black text-emerald-700">{redParts(tool.visual).red} of {redParts(tool.visual).total} red</span> : null}
                </span>
              ) }))} />
            <div className="mt-1 flex flex-wrap items-center justify-center gap-3">
              <p className="m-0 text-center text-[15px] font-bold text-[#4c3d75]" aria-live="polite" data-chance-line-hint>{lineHint}</p>
              {!lineRight ? (
                <button type="button" onClick={checkLine} disabled={settled || !allPlaced} data-chance-line-check
                  className="min-h-[44px] rounded-lg bg-[#6d3f9c] px-5 font-black text-white shadow-md transition hover:bg-[#5a3183] active:scale-95 disabled:opacity-40">
                  Check the line
                </button>
              ) : null}
            </div>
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
