"use client";

import { useState } from "react";
import { Check } from "lucide-react";
import { TaskHeading } from "@/components/starpath/StarpathShapeTaskCard";
import OptionReadAloudButton from "@/components/OptionReadAloudButton";
import StatisticaPlot from "@/components/statistica/StatisticaPlot";
import { useLessonLevel } from "@/lib/level1-look";
import { SlimTypedAnswer } from "@/components/drag/SlimTypedAnswer";
import { STATISTICA_L4_HANDS_ON_LEVEL, dotPlotDisplay, optionForTyped, rangeBracketTask, stacksFromValues, typedGraphRead } from "@/lib/statistica-level4-6-hands-on";
import { StatisticaDotPlot } from "@/components/statistica/StatisticaDotPlot";
import type { PracticeTask } from "@/data/activities/year1/practice-task";

type Task = Extract<PracticeTask, { kind: "statisticaInference" }>;

// Read a data display, then choose the conclusion the data actually supports
// (Year 3 "make inferences in context").
export default function StatisticaInferenceCard({ task, onCorrect, onWrong }: { task: Task; onCorrect: (response?: string) => void; onWrong: (answer?: string) => void }) {
  const [chosen, setChosen] = useState<string | null>(null);
  const [settled, setSettled] = useState(false);
  const level = useLessonLevel();
  const typed = typedGraphRead(level, task);
  // Level 4 sets the statements (or the typed answer box) beside the graph, its columns narrowed to fit,
  // so Check is on screen on an iPad without scrolling.
  const beside = level === STATISTICA_L4_HANDS_ON_LEVEL;
  // Level 6 range: the scores on a dot plot, and the bracket stretched lowest to highest opens the box.
  const range = rangeBracketTask(level, task);
  const stacks = range ? stacksFromValues(task.categories.map((cat) => cat.count)) : task.categories;
  const lowest = stacks.findIndex((s) => s.count > 0), highest = stacks.length - 1 - [...stacks].reverse().findIndex((s) => s.count > 0);
  // The bracket starts across the whole number line; its ends are pulled in to the lowest and highest dots.
  const [bracket, setBracket] = useState({ lo: 0, hi: Math.max(0, stacks.length - 1) });
  const stretched = !range || (bracket.lo === lowest && bracket.hi === highest);
  const dotPlot = range || dotPlotDisplay(level, task);
  const second = task.secondDisplay;
  const plot = dotPlot
    ? <StatisticaDotPlot stacks={stacks} unitLabel={range ? task.prompt.split(":")[0] : undefined} bracket={range && !settled ? { ...bracket, onChange: (lo, hi) => setBracket({ lo, hi }) } : undefined} />
    : second
      // Two classes, two kinds of graph, side by side: the child reads one category in each.
      ? <div className="grid gap-3 md:grid-cols-2" data-compare-displays>
          <StatisticaPlot categories={task.categories} display={task.display} title={task.title} dense />
          <StatisticaPlot categories={second.categories} display={second.display} title={second.title} dense />
        </div>
      // Level 4 prints every graph's title (L4-ST-03); other levels draw the single graph as before.
      : <StatisticaPlot categories={task.categories} display={task.display} dense={beside} title={level === 4 ? task.title : undefined} />;

  // Levels 4-6 graph reads that work out a number: typed, then marked as the matching choice.
  function submitTyped(text: string) {
    if (settled || !text.trim()) return;
    setSettled(true);
    const option = optionForTyped(text, task.options);
    if (option && (task.correctOptionIds ?? []).includes(option.id)) onCorrect(option.id); else onWrong(option?.id ?? text);
  }

  function submit() {
    if (settled || !chosen) return;
    setSettled(true);
    if (task.correctOptionIds.includes(chosen)) onCorrect(chosen); else onWrong(chosen);
  }

  const choices = <>
    <div className="mx-auto grid max-w-lg gap-2">
      {task.options.map((option) => (
        <div key={option.id} className="relative">
          <button type="button" onClick={() => !settled && setChosen(option.id)} className={["min-h-12 w-full rounded-lg border-2 px-3 py-2 pr-10 text-left text-sm font-bold transition", chosen === option.id ? "border-[#f06b64] bg-[#fff0df] text-[#5b2e27] ring-2 ring-[#f2bc45]/55" : "border-[#b9caaa] bg-[#fffaf0] text-[#244531] hover:border-[#f06b64]"].join(" ")}>{option.label}</button>
          <OptionReadAloudButton text={option.label} className="absolute right-1 top-1/2 -translate-y-1/2 scale-90" />
        </div>
      ))}
    </div>
    <div className="flex justify-center">
      <button type="button" onClick={submit} disabled={settled || !chosen} className="flex h-12 items-center gap-2 rounded-lg bg-[#c74f4b] px-7 font-black text-white shadow-md transition hover:bg-[#a93f3c] active:scale-95 disabled:opacity-40"><Check className="h-5 w-5" /> Check</button>
    </div>
  </>;

  return (
    <div className="space-y-4">
      <TaskHeading prompt={task.prompt} speech={task.speakText === task.prompt ? task.prompt : `${task.prompt}. ${task.speakText}`} />

      {/* A number read off the graph is typed beside it. */}
      {typed ? (
        <div className="grid items-center gap-4 lg:grid-cols-[minmax(0,1fr)_280px]">
          {plot}
          <SlimTypedAnswer tone="statistica" label="Type your answer" units={[""]} ready={!settled && stretched}
            waitingNote={range && !stretched ? "Drag the bracket's ends to the lowest and the highest dot first." : ""} onSubmit={([typed]) => (stretched ? submitTyped(typed ?? "") : undefined)} />
        </div>
      ) : beside || second || level === 3 ? (
        // Level 3 sets the sentences beside the graph too, so Check fits a 1180 x 820 screen.
        <div className="grid items-center gap-4 lg:grid-cols-[minmax(0,1fr)_240px]">{plot}<div className="space-y-4">{choices}</div></div>
      ) : <>{plot}{choices}</>}
    </div>
  );
}
