"use client";

import { useState } from "react";
import ReadAloudBtn from "@/components/ReadAloudBtn";
import OptionReadAloudButton from "@/components/OptionReadAloudButton";
import { MathFormattedText } from "@/components/FractionText";
import ChanceVisual from "@/components/chance-hollow/ChanceVisual";
import ChanceShareLine from "@/components/chance-hollow/ChanceShareLine";
import ChanceTypedAnswer from "@/components/chance-hollow/ChanceTypedAnswer";
import type { PracticeTask } from "@/data/activities/year1/practice-task";
import { useLessonLevel } from "@/lib/level1-look";
import DiceTapGrid from "@/components/chance-hollow/DiceTapGrid";
import { chanceQuizCountTyped, chanceQuizFractionTyped, optionAtShare, probabilityPlaceTask } from "@/lib/chance-level4-6-hands-on";
import { quizDiceTapPlan } from "@/lib/chance-level5-hands-on";

type ChanceQuizTask = Extract<PracticeTask, { kind: "chanceQuizQuestion" }>;

export default function ChanceQuizQuestionCard({ task, onCorrect, onWrong }: {
  task: ChanceQuizTask;
  onCorrect: (response?: string) => void;
  onWrong: (answer?: string) => void;
}) {
  const [picked, setPicked] = useState<string | null>(null);
  const level = useLessonLevel();
  const onLine = probabilityPlaceTask(level, task);
  // Level 4 quizzes: counting the parts is the skill, so pictures show no colour counts, and
  // "How many…?" counts are typed rather than picked.
  const levelFour = level === 4;
  // Level 5 Weeks 3-5 (CH5-15): dice-pair counts are tapped on the grid then typed, and other counts
  // and relative frequencies are typed, as in the lessons.
  const diceTap = quizDiceTapPlan(level, task);
  const typedKind = diceTap ? null : chanceQuizCountTyped(level, task) ? "count" : chanceQuizFractionTyped(level, task) ? "fraction" : null;
  // A typed Level 5 answer is read without the choices, which would give it away.
  const readText = level === 5 && (diceTap || typedKind) ? task.prompt : task.speakText;
  // Level 5: four short choices under a picture sit two by two, so Next stays on screen after answering.
  const twoByTwo = level === 5 && !!task.visual && task.options.length === 4 && task.options.every((option) => option.length <= 56);

  function choose(option: string) {
    setPicked(option);
    if (option === task.answer) onCorrect(option);
    else onWrong(option);
  }

  return (
    <div className="space-y-5">
      <div className="flex items-start justify-between gap-3">
        <h2 className="text-xl font-black leading-tight text-[#2b1730] md:text-2xl">
          <MathFormattedText text={task.prompt} fractionSize="lg" />
        </h2>
        <ReadAloudBtn text={readText} label="Read" className="shrink-0 border-[#b4588d]/35 bg-white text-[#6e315d]" />
      </div>
      {task.visual && !diceTap ? (
        <ChanceVisual visual={task.visual} hideCounts={levelFour} onLight={level === 6} />
      ) : null}
      {onLine ? <PlaceOnScale task={task} onChoose={choose} /> : diceTap ? (
        <DiceTapGrid plan={diceTap} locked={picked !== null} reveal={false} onAnswer={(typed, correct) => choose(correct ? task.answer : typed)} />
      ) : typedKind ? (
        <ChanceTypedAnswer kind={typedKind} options={task.options} locked={false} onAnswer={choose} />
      ) : (
      <div className={`grid gap-3 ${twoByTwo ? "sm:grid-cols-2" : ""}`}>
        {task.options.map((option) => (
          <button
            key={option}
            type="button"
            onClick={() => choose(option)}
            className={`flex min-h-14 items-center justify-between gap-3 rounded-lg border-2 px-5 py-3 text-left text-lg font-black transition ${option === picked ? "border-[#9e4f86] bg-[#f8e8f3] text-[#542345]" : "border-[#e2cfe0] bg-white text-[#35233b] hover:border-[#b4588d] hover:bg-[#fff8fc]"}`}
          >
            <span><MathFormattedText text={option} fractionSize="lg" /></span>
            <OptionReadAloudButton text={option} />
          </button>
        ))}
      </div>
      )}
    </div>
  );
}

const PLACE_INSTRUCTION = "Drag the fraction to its place on the scale, then press Check.";

/**
 * Level 6 "Where does 1/4 sit on a 0 to 1 probability scale?": the choices are marked on the scale and
 * the fraction card is dragged to one (it settles on the nearest). Check marks the choice it sits on,
 * just as tapping that choice was.
 */
function PlaceOnScale({ task, onChoose }: { task: ChanceQuizTask; onChoose: (option: string) => void }) {
  const [placed, setPlaced] = useState<Record<string, number>>({});
  const [done, setDone] = useState(false);
  const fraction = /(\d+\/\d+)/.exec(task.prompt)?.[1] ?? "";
  const stops = task.options.map(Number);
  const settle = (share: number) => stops.reduce((best, at) => (Math.abs(at - share) < Math.abs(best - share) ? at : best), stops[0]);
  const at = placed.card;
  const option = at === undefined ? null : optionAtShare(at, task.options);
  // Arrow keys hop to the next choice along the scale.
  const sorted = [...stops].sort((a, b) => a - b);
  const gap = Math.min(...sorted.slice(1).map((v, i) => v - sorted[i]), 0.25);
  return (
    <div className="space-y-3 rounded-xl border border-[#e2cfe0] bg-white p-3" data-chance-scale-place>
      <p className="m-0 flex items-center justify-center gap-2 text-center text-[15px] font-bold text-[#542345]">{PLACE_INSTRUCTION}<OptionReadAloudButton text={PLACE_INSTRUCTION} /></p>
      <ChanceShareLine locked={done} step={gap} settle={settle} placed={placed}
        onPlace={(id, share) => setPlaced((current) => (current[id] === share ? current : { ...current, [id]: share }))}
        ticks={Array.from({ length: 11 }, (_, k) => k / 10)}
        marks={[{ at: 0, label: "0" }, { at: 1, label: "1" }, ...task.options.map((o) => ({ at: Number(o), label: o }))]}
        cards={[{ id: "card", label: fraction, face: <span className="px-1 text-xl font-black text-[#542345]"><MathFormattedText text={fraction} fractionSize="lg" /></span> }]} />
      <div className="flex justify-center">
        <button type="button" disabled={!option || done} data-chance-scale-check
          onClick={() => { if (!option) return; setDone(true); onChoose(option); }}
          className="min-h-[52px] rounded-xl bg-[#9e4f86] px-8 text-lg font-black text-white disabled:opacity-40">Check</button>
      </div>
    </div>
  );
}
