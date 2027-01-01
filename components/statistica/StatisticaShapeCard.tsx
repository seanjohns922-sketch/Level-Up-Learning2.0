"use client";

import { useState } from "react";
import { Check } from "lucide-react";
import { TaskHeading } from "@/components/starpath/StarpathShapeTaskCard";
import OptionReadAloudButton from "@/components/OptionReadAloudButton";
import StatisticaPlot from "@/components/statistica/StatisticaPlot";
import { useLessonLevel } from "@/lib/level1-look";
import { STATISTICA_L4_HANDS_ON_LEVEL } from "@/lib/statistica-level4-6-hands-on";
import type { PracticeTask } from "@/data/activities/year1/practice-task";

type Task = Extract<PracticeTask, { kind: "statisticaShape" }>;

// Statistica Level 4 — describe a distribution (AC9M4ST02): where the data is
// concentrated, its overall shape, and how spread out / variable it is. Two
// data sets are shown side by side for compare / variation questions.
export default function StatisticaShapeCard({ task, onCorrect, onWrong, weeklyQuiz = false }: { task: Task; onCorrect: (response?: string) => void; onWrong: (answer?: string) => void; weeklyQuiz?: boolean }) {
  const [chosen, setChosen] = useState<string | null>(null);
  const [settled, setSettled] = useState(false);
  const twoSets = Boolean(task.categoriesB);
  // Level 4, and every weekly quiz (Level 6's voyages), lay the choices and Check out so the choices, Check and
  // Next are on screen at 1180 × 820 without scrolling: beside one graph, or in one row under two.
  const compact = useLessonLevel() === STATISTICA_L4_HANDS_ON_LEVEL || weeklyQuiz;
  // Both plots share one axis so a taller bar always means more (a compare /
  // variation judgement is meaningless if the two graphs use different scales).
  const sharedMax = twoSets
    ? Math.max(...task.categories.map((c) => c.count), ...task.categoriesB!.map((c) => c.count))
    : undefined;

  function submit() {
    if (settled || !chosen) return;
    setSettled(true);
    if (task.correctOptionIds.includes(chosen)) onCorrect(chosen); else onWrong(chosen);
  }

  const pair = twoSets ? (
    <div className="mx-auto flex w-full max-w-2xl flex-col items-stretch gap-3 sm:flex-row">
      <figure className="flex-1">
        <figcaption className="mb-1 text-center text-xs font-black uppercase tracking-[0.12em] text-[#f2bc45]/75">{task.setLabelA ?? "Set A"}</figcaption>
        <StatisticaPlot categories={task.categories} display="columns" labelReadAloud={false} axisMax={sharedMax} dense />
      </figure>
      <figure className="flex-1">
        <figcaption className="mb-1 text-center text-xs font-black uppercase tracking-[0.12em] text-[#f2bc45]/75">{task.setLabelB ?? "Set B"}</figcaption>
        <StatisticaPlot categories={task.categoriesB!} display="columns" labelReadAloud={false} axisMax={sharedMax} dense />
      </figure>
    </div>
  ) : null;
  // A titled pair (Level 4, L4-ST-03) has its title above both graphs; an untitled pair is drawn as it was.
  const plots = pair ? (
    task.title ? (
      <div className="mx-auto w-full max-w-2xl">
        <div className="mb-2 text-center text-sm font-black uppercase tracking-[0.12em] text-[#244531]" data-plot-title>{task.title}</div>
        {pair}
      </div>
    ) : pair
  ) : (
    <StatisticaPlot categories={task.categories} display="columns" dense={compact} title={task.title} />
  );
  const options = (
    <div className={`mx-auto grid max-w-lg gap-2 ${compact && twoSets ? "w-full sm:grid-cols-2" : ""}`}>
      {task.options.map((option) => (
        <div key={option.id} className="relative">
          <button type="button" onClick={() => !settled && setChosen(option.id)} className={["min-h-12 w-full rounded-lg border-2 px-3 py-2 pr-10 text-left text-sm font-bold transition", chosen === option.id ? "border-[#f06b64] bg-[#fff0df] text-[#5b2e27] ring-2 ring-[#f2bc45]/55" : "border-[#b9caaa] bg-[#fffaf0] text-[#244531] hover:border-[#f06b64]"].join(" ")}>{option.label}</button>
          <OptionReadAloudButton text={option.label} className="absolute right-1 top-1/2 -translate-y-1/2 scale-90" />
        </div>
      ))}
    </div>
  );
  const check = (
    <div className="flex justify-center">
      <button type="button" onClick={submit} disabled={settled || !chosen} className="flex h-12 items-center gap-2 rounded-lg bg-[#c74f4b] px-7 font-black text-white shadow-md transition hover:bg-[#a93f3c] active:scale-95 disabled:opacity-40"><Check className="h-5 w-5" /> Check</button>
    </div>
  );

  return (
    <div className="space-y-4">
      <TaskHeading prompt={task.prompt} speech={task.speakText === task.prompt ? task.prompt : `${task.prompt}. ${task.speakText}`} />
      {!compact ? <>{plots}{options}{check}</> : twoSets ? (
        // Two graphs: they fill the width, so the two choices and Check sit in one row under them.
        <>{plots}<div className="mx-auto flex max-w-2xl flex-col items-center gap-3 sm:flex-row">{options}{check}</div></>
      ) : (
        // One graph: the choices and Check sit beside it on wide screens.
        <div className="grid items-center gap-4 lg:grid-cols-[minmax(0,1fr)_240px]">{plots}<div className="space-y-4">{options}{check}</div></div>
      )}
    </div>
  );
}
