"use client";

import { useMemo, useState } from "react";
import { Check, Minus } from "lucide-react";
import { TaskHeading } from "@/components/starpath/StarpathShapeTaskCard";
import OptionReadAloudButton from "@/components/OptionReadAloudButton";
import StatisticaPlot from "@/components/statistica/StatisticaPlot";
import { SlimTypedAnswer } from "@/components/drag/SlimTypedAnswer";
import { useLessonLevel } from "@/lib/level1-look";
import { STATISTICA_L4_HANDS_ON_LEVEL, optionForTyped } from "@/lib/statistica-level4-6-hands-on";
import type { PracticeTask } from "@/data/activities/year1/practice-task";

type Task = Extract<PracticeTask, { kind: "statisticaInvestigation" }>;
type Survey = Task["surveys"][number];

// Statistica Level 4 — a guided statistical investigation (AC9M4ST03). One card
// walks the whole cycle: choose a question, predict, see the class data, build
// the column graph, then analyse your own data set.
type Step = "choose" | "predict" | "reveal" | "build" | "analyse";

const isNumberLabel = (label: string) => /^\d+$/.test(label.trim());

export default function StatisticaInvestigationCard({ task, onCorrect, onWrong, assessmentMode = false, onAssessmentAnswer }: { task: Task; onCorrect: () => void; onWrong: (answer?: string, correctAnswer?: string) => void; assessmentMode?: boolean; onAssessmentAnswer?: (correct: boolean, response: string) => void }) {
  // Level 4 lessons: the bars are dragged as in the Week 3 column builds, numbers are typed, and a wrong
  // answer shows the child's answer and the right one. Tests (assessmentMode) and Levels 5-6 are unchanged.
  const level4Lesson = useLessonLevel() === STATISTICA_L4_HANDS_ON_LEVEL && !assessmentMode;
  const [step, setStep] = useState<Step>("choose");
  const [surveyId, setSurveyId] = useState<string | null>(null);
  const [prediction, setPrediction] = useState<string | null>(null);
  const [built, setBuilt] = useState<number[]>([]);
  const [buildTried, setBuildTried] = useState(false);
  const [chosen, setChosen] = useState<string | null>(null);
  const [analysisIndex, setAnalysisIndex] = useState(0);
  const [settled, setSettled] = useState(false);

  const [analysisAnswers, setAnalysisAnswers] = useState<string[]>([]);
  const [firstBuildCorrect, setFirstBuildCorrect] = useState(false);

  const buildStep = task.buildStep ?? 1;
  const survey = useMemo<Survey | null>(() => task.surveys.find((s) => s.id === surveyId) ?? null, [task.surveys, surveyId]);

  function chooseSurvey(s: Survey) {
    setSurveyId(s.id);
    setBuilt(s.categories.map(() => 0));
    setStep("predict");
  }
  function addBar(i: number, delta: number) {
    setBuilt((b) => b.map((v, j) => (j === i ? Math.max(0, Math.min(Math.max(...survey!.categories.map(c => c.count)) + buildStep * 3, v + delta)) : v)));
  }
  const sourceTable = survey ? <table className="mx-auto w-full max-w-lg rounded-lg border border-[#b9caaa] bg-white text-[#244531]">
    <caption className="p-2 font-bold">Recorded survey data</caption>
    <thead><tr><th scope="col" className="px-3 py-2 text-left">Category</th><th scope="col" className="px-3 py-2 text-right">Count</th></tr></thead>
    <tbody>{survey.categories.map(category => <tr key={category.label}><th scope="row" className="px-3 py-2 text-left font-normal">{category.label}</th><td className="px-3 py-2 text-right">{category.count}</td></tr>)}</tbody>
  </table> : null;
  const buildMatches = Boolean(survey) && survey!.categories.every((c, i) => built[i] === c.count);
  function checkBuild() {
    if (assessmentMode) {
      setFirstBuildCorrect(buildMatches);
      setStep("analyse");
      return;
    }
    setBuildTried(true);
    if (buildMatches) setStep("analyse");
  }
  function submitAnalysis(picked: string | null = chosen) {
    if (settled || !picked || !survey) return;
    const q = survey.analyses[analysisIndex]!;
    if (assessmentMode && onAssessmentAnswer) {
      const answers = [...analysisAnswers, picked];
      setAnalysisAnswers(answers);
      if (analysisIndex + 1 < survey.analyses.length) {
        setAnalysisIndex(analysisIndex + 1); setChosen(null);
      } else {
        setSettled(true);
        onAssessmentAnswer(firstBuildCorrect && survey.analyses.every((item, i) => item.correctOptionIds.includes(answers[i]!)), JSON.stringify({ surveyId, prediction, built, analysisAnswers: answers }));
      }
      return;
    }
    if (!q.correctOptionIds.includes(picked)) {
      setSettled(true);
      if (!level4Lesson) { onWrong(picked); return; }
      const labelOf = (id: string) => q.options.find((o) => o.id === id)?.label ?? id;
      onWrong(labelOf(picked), q.correctOptionIds.map(labelOf).join(", "));
      return;
    }
    if (analysisIndex + 1 < survey.analyses.length) {
      setAnalysisIndex(analysisIndex + 1);
      setChosen(null);
    } else {
      setSettled(true);
      onCorrect();
    }
  }

  // A typed number is marked as the choice with that number; any other number is wrong as typed.
  function submitTypedAnalysis(text: string) {
    if (settled || !text.trim() || !survey) return;
    const q = survey.analyses[analysisIndex]!;
    const option = optionForTyped(text, q.options);
    if (option) { submitAnalysis(option.id); return; }
    setSettled(true);
    onWrong(text.trim(), q.options.filter((o) => q.correctOptionIds.includes(o.id)).map((o) => o.label).join(", "));
  }

  const predictionLabel = survey?.categories.find((c) => c.id === prediction)?.label ?? null;
  // Level 4 surveys count 100-120 students, so they are a whole year level, not one class.
  const surveyName = level4Lesson ? "Year 4" : "class";

  return (
    <div className="space-y-4">
      {/* Step banner so the child always knows where they are in the cycle */}
      <ol className="mx-auto flex max-w-xl items-center justify-center gap-1.5 text-[10px] font-black uppercase tracking-[0.1em]">
        {(["choose", "predict", "reveal", "build", "analyse"] as Step[]).map((s, i) => {
          const order: Step[] = ["choose", "predict", "reveal", "build", "analyse"];
          const done = order.indexOf(step) > i;
          const active = step === s;
          return (
            <li key={s} className={["rounded-full px-2.5 py-1", active ? "bg-[#c74f4b] text-white" : done ? "bg-[#e7f0e2] text-[#3d8b6f]" : "bg-[#eee7da] text-[#a79b86]"].join(" ")}>
              {s === "reveal" ? "data" : s}
            </li>
          );
        })}
      </ol>

      {step === "choose" && (
        <>
          <TaskHeading prompt={task.prompt} speech={task.speakText === task.prompt ? task.prompt : `${task.prompt}. ${task.speakText}`} />
          <div className="mx-auto grid max-w-xl gap-2">
            {task.surveys.map((s) => (
              <div key={s.id} className="relative">
                <button type="button" onClick={() => chooseSurvey(s)} className="min-h-12 w-full rounded-lg border-2 border-[#b9caaa] bg-[#fffaf0] px-4 py-3 pr-10 text-left text-sm font-black text-[#244531] transition hover:border-[#f06b64]">{s.question}</button>
                <OptionReadAloudButton text={s.question} className="absolute right-1 top-1/2 -translate-y-1/2 scale-90" />
              </div>
            ))}
          </div>
        </>
      )}

      {step === "predict" && survey && (
        <>
          <TaskHeading prompt={`${survey.question} Before the results — which do you predict will be MOST popular?`} speech={`${survey.question}. Which do you predict will be most popular?`} />
          <div className="mx-auto grid max-w-lg grid-cols-2 gap-2">
            {survey.categories.map((c) => (
              <button key={c.id} type="button" onClick={() => { setPrediction(c.id); setStep("reveal"); }} className="min-h-12 rounded-lg border-2 border-[#b9caaa] bg-[#fffaf0] px-3 py-2 text-sm font-black text-[#244531] transition hover:border-[#f06b64]">{c.label}</button>
            ))}
          </div>
        </>
      )}

      {step === "reveal" && survey && (
        <>
          <TaskHeading prompt={`Here are the results from a ${surveyName} survey.`} speech={`Here are the results from a ${surveyName} survey. ${predictionLabel ? `You predicted ${predictionLabel}.` : ""}`} />
          <div className="mx-auto max-w-sm overflow-hidden rounded-xl border-2 border-[#b9caaa] bg-[#fffaf0]">
            {survey.categories.map((c, i) => (
              <div key={c.id} className={`flex items-center justify-between px-4 py-2.5 ${i > 0 ? "border-t border-[#e2ddce]" : ""}`}>
                <span className="flex items-center gap-2 text-sm font-black text-[#244531]"><span className="h-3.5 w-3.5 rounded-sm" style={{ background: c.color }} />{c.label}</span>
                <span className="text-base font-black tabular-nums text-[#244531]">{c.count}</span>
              </div>
            ))}
          </div>
          <div className="flex justify-center">
            <button type="button" onClick={() => setStep("build")} className="flex h-12 items-center gap-2 rounded-lg bg-[#c74f4b] px-7 font-black text-white shadow-md transition hover:bg-[#a93f3c] active:scale-95">Make the graph</button>
          </div>
        </>
      )}

      {step === "build" && survey && (
        <>
          <TaskHeading prompt="Build the column graph to match the survey data." speech={`Build the column graph so each bar matches the data. ${level4Lesson ? `Each grid line is ${buildStep}. Drag each bar up to its value.` : buildStep > 1 ? `Each tap is worth ${buildStep}.` : ""}`} />
          {assessmentMode ? sourceTable : null}
          {level4Lesson ? (
            <StatisticaPlot
              categories={survey.categories}
              display="columns"
              values={built}
              labelReadAloud={false}
              axisStep={buildStep > 1 ? buildStep : undefined}
              dragBars={{ step: buildStep, disabled: false, onChange: (index, value) => setBuilt((b) => b.map((v, j) => (j === index ? value : v))) }}
              footer={(cat, i) => <div className={`mt-1 text-[11px] font-black ${built[i] === cat.count ? "text-emerald-300" : "text-amber-300"}`}>aim {cat.count}</div>}
            />
          ) : <StatisticaPlot
            categories={survey.categories}
            display="columns"
            values={built}
            labelReadAloud={false}
            footer={(cat, i) => (
              <>
                {!assessmentMode && <div className={`mt-1 text-[11px] font-black ${built[i] === cat.count ? "text-emerald-300" : "text-amber-300"}`}>aim {cat.count}</div>}
                <div className="mt-1 flex gap-1">
                  <button type="button" onClick={() => addBar(i, -buildStep)} aria-label={`remove ${buildStep} from ${cat.label}`} className="grid h-11 w-11 place-items-center rounded-md border-2 border-[#b9caaa] bg-white text-[#244531] transition hover:border-[#f06b64]"><Minus className="h-4 w-4" /></button>
                  <button type="button" onClick={() => addBar(i, buildStep)} aria-label={`add ${buildStep} to ${cat.label}`} className="grid h-11 w-11 place-items-center rounded-md border-2 border-[#c74f4b] bg-[#fff0df] text-base font-black text-[#8f302d] transition hover:bg-[#ffe2d5]">{buildStep > 1 ? `+${buildStep}` : "+"}</button>
                </div>
              </>
            )}
          />}
          {buildTried && !buildMatches && (
            <p className="text-center text-sm font-bold text-[#c74f4b]">Not yet — make each bar reach its aim.</p>
          )}
          <div className="flex justify-center">
            <button type="button" onClick={checkBuild} className="flex h-12 items-center gap-2 rounded-lg bg-[#c74f4b] px-7 font-black text-white shadow-md transition hover:bg-[#a93f3c] active:scale-95"><Check className="h-5 w-5" /> {assessmentMode ? "Submit graph" : "Check graph"}</button>
          </div>
        </>
      )}

      {step === "analyse" && survey && (() => {
        const authored = survey.analyses[analysisIndex]!;
        const q = assessmentMode ? { ...authored, prompt: authored.prompt.replace(/graph/gi, "data") } : authored;
        return (
        <>
          <p className="text-center text-[11px] font-black uppercase tracking-[0.14em] text-[#c74f4b]">Question {analysisIndex + 1} of {survey.analyses.length}</p>
          <TaskHeading prompt={q.prompt} speech={assessmentMode ? q.prompt : `${q.prompt}. ${q.speak}`} />
          {level4Lesson && q.options.every((o) => isNumberLabel(o.label)) ? (
            <div className="grid items-center gap-4 lg:grid-cols-[minmax(0,1fr)_280px]">
              <StatisticaPlot categories={survey.categories} display="columns" labelReadAloud={false} />
              <SlimTypedAnswer key={analysisIndex} tone="statistica" label="Type your answer" units={[survey.unit]} ready={!settled} waitingNote="" onSubmit={([typed]) => submitTypedAnalysis(typed ?? "")} />
            </div>
          ) : (() => {
            const choices = (
              <>
                <div className={level4Lesson ? "grid gap-2" : "mx-auto grid max-w-lg gap-2"}>
                  {q.options.map((option) => (
                    <div key={option.id} className="relative">
                      <button type="button" onClick={() => !settled && setChosen(option.id)} className={["min-h-12 w-full rounded-lg border-2 px-3 py-2 pr-10 text-left text-sm font-bold transition", chosen === option.id ? "border-[#f06b64] bg-[#fff0df] text-[#5b2e27] ring-2 ring-[#f2bc45]/55" : "border-[#b9caaa] bg-[#fffaf0] text-[#244531] hover:border-[#f06b64]"].join(" ")}>{option.label}</button>
                      <OptionReadAloudButton text={option.label} className="absolute right-1 top-1/2 -translate-y-1/2 scale-90" />
                    </div>
                  ))}
                </div>
                <div className="flex justify-center">
                  <button type="button" onClick={() => submitAnalysis()} disabled={settled || !chosen} className="flex h-12 items-center gap-2 rounded-lg bg-[#c74f4b] px-7 font-black text-white shadow-md transition hover:bg-[#a93f3c] active:scale-95 disabled:opacity-40"><Check className="h-5 w-5" /> Check</button>
                </div>
              </>
            );
            // Level 4: the choices sit beside the graph, as the typed answer does, so Check stays on an iPad screen.
            return level4Lesson ? (
              <div className="grid items-center gap-4 lg:grid-cols-[minmax(0,1fr)_280px]">
                <StatisticaPlot categories={survey.categories} display="columns" labelReadAloud={false} />
                <div className="flex flex-col gap-3">{choices}</div>
              </div>
            ) : (
              <>
                {assessmentMode ? sourceTable : <StatisticaPlot categories={survey.categories} display="columns" labelReadAloud={false} />}
                {choices}
              </>
            );
          })()}
        </>
        );
      })()}
    </div>
  );
}
