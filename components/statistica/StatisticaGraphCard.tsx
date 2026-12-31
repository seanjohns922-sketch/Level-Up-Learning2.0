"use client";

import { useMemo, useState } from "react";
import { useEarlyHandsOn, useLessonLevel } from "@/lib/level1-look";
import { useQuizPicks } from "@/lib/quiz-picks";
import StatisticaVoteGraph from "@/components/statistica/StatisticaVoteGraph";
import { votesForCounts } from "@/lib/statistica-level1-hands-on";
import { dragBarsAt } from "@/lib/statistica-level3-hands-on";
import { buildAxisStep, dotPlotModeTask } from "@/lib/statistica-level4-6-hands-on";
import { StatisticaDotPlot } from "@/components/statistica/StatisticaDotPlot";
import { SlimTypedAnswer } from "@/components/drag/SlimTypedAnswer";
import { STATISTICA_L4_HANDS_ON_LEVEL, optionForTyped, typedGraphRead } from "@/lib/statistica-level4-6-hands-on";
import { typedCountRead } from "@/lib/statistica-level1-hands-on";
import { Check, Minus } from "lucide-react";
import { TaskHeading } from "@/components/starpath/StarpathShapeTaskCard";
import OptionReadAloudButton from "@/components/OptionReadAloudButton";
import StatisticaPlot from "@/components/statistica/StatisticaPlot";
import type { PracticeTask } from "@/data/activities/year1/practice-task";

type Task = Extract<PracticeTask, { kind: "statisticaGraph" }>;

type Props = { task: Task; onCorrect: (response?: string) => void; onWrong: (answer?: string, correctAnswer?: string) => void };

export default function StatisticaGraphCard(props: Props) {
  const { task } = props;
  const level = useLessonLevel();
  const early = useEarlyHandsOn();
  // Levels 5-6 modes are found on a dot plot: tap the stacks, then type the mode.
  if (dotPlotModeTask(level, task)) return <DotPlotMode {...props} />;
  const voteBuild = early && task.mode === "build" && task.display !== "columns" && !task.sourceObservations?.length && !task.sourceFrequencies?.length;
  return voteBuild ? <VoteBuild {...props} /> : <GraphCard {...props} />;
}

/**
 * Levels 5-6 "What is the MODE?": the data as a dot plot. The child taps the stacks to compare them
 * (the picked one turns red), then types the mode. The typed value is marked as the matching choice.
 */
function DotPlotMode({ task, onCorrect, onWrong }: Props) {
  const [picked, setPicked] = useState<number | null>(null);
  const [settled, setSettled] = useState(false);
  function submit(typed: string[]) {
    const texts = typed.filter((text) => text.trim());
    if (settled || picked === null || !texts.length) return;
    setSettled(true);
    const options = texts.map((text) => optionForTyped(text, task.options ?? []));
    const correct = new Set(task.correctOptionIds ?? []);
    if (!task.allModes) {
      const option = options[0];
      if (option && correct.has(option.id)) onCorrect(option.id); else onWrong(option?.id ?? texts[0]);
      return;
    }
    // Every mode: each typed value is a mode, and every mode is typed (in any order).
    const typedIds = new Set(options.map((option) => option?.id));
    const right = options.every((option) => option && correct.has(option.id)) && typedIds.size === correct.size;
    if (right) onCorrect(options.map((option) => option!.id).join(","));
    else onWrong(texts.join(" and "));
  }
  return (
    <div className="space-y-4">
      <TaskHeading prompt={task.prompt} speech={task.speakText === task.prompt ? task.prompt : `${task.prompt}. ${task.speakText}`} />
      <div className="mx-auto grid w-full max-w-4xl items-center gap-4 lg:grid-cols-[minmax(0,1fr)_280px]">
        <StatisticaDotPlot stacks={task.categories} selected={picked} onStackTap={settled ? undefined : setPicked} />
        <SlimTypedAnswer tone="statistica" label={task.allModes ? "Type the mode, or both modes" : "What is the mode?"} units={task.allModes ? ["and", ""] : [""]}
          someBlank={task.allModes} ready={picked !== null && !settled}
          waitingNote="Tap the stack you think is tallest first." onSubmit={submit} />
      </div>
    </div>
  );
}

// Levels 1 and 2 build: one vote card for each vote in the data. Each card dragged into a column becomes one
// picture (or object), so the child builds the display one-to-one. Any column takes any vote; Check
// compares every column with the data, exactly as the +/- version did.
function VoteBuild({ task, onCorrect, onWrong }: Props) {
  // Levels 1 and 2 (L1-11, L2-ST-02): a tap picks a vote up and a tap on a column drops it, and the counts wait for Check.
  const level = useLessonLevel();
  const pickThenDrop = level === 1 || level === 2;
  const [placement, setPlacement] = useState<Record<string, string>>({});
  const [settled, setSettled] = useState(false);
  const votes = useMemo(() => votesForCounts(task.categories), [task.categories]);
  const done = Object.keys(placement).length === votes.length;
  function submit() {
    if (settled || !done) return;
    setSettled(true);
    const built = task.categories.map((cat) => votes.filter((vote) => placement[vote.id] === cat.id).length);
    if (task.categories.every((cat, i) => built[i] === cat.count)) onCorrect(JSON.stringify(built));
    else onWrong(task.categories.map((cat, i) => `${cat.label} ${built[i]}`).join(", "));
  }
  return (
    <div className="space-y-4">
      <TaskHeading prompt={task.prompt} speech={task.speakText === task.prompt ? task.prompt : `${task.prompt}. ${task.speakText}`} />
      <StatisticaVoteGraph title={task.display === "objects" ? "Our object display" : "Our picture graph"} votes={votes} columns={task.categories} display={task.display === "objects" ? "objects" : "pictures"}
        placement={placement} strict={false} locked={settled} pickThenDrop={pickThenDrop}
        onPlace={(voteId, columnId) => setPlacement((current) => (current[voteId] ? current : { ...current, [voteId]: columnId }))}
        onRemove={(voteId) => setPlacement((current) => Object.fromEntries(Object.entries(current).filter(([id]) => id !== voteId)))} />
      <div className="flex flex-wrap items-center justify-center gap-3">
        <span className="text-sm font-bold text-[#496253]">{done ? "Every vote is on. Check your graph." : pickThenDrop ? "Drag each vote into its column, or tap a vote and then its column. Tap a picture to take it off." : "Drag each vote up into its column, or tap it. Tap a picture to take it off."}</span>
        <SubmitButton disabled={settled || !done} onClick={submit} />
      </div>
    </div>
  );
}

// One-to-one displays (objects), picture graphs and column graphs. build = fill
// each column to its target; read/compare/claim = answer about the display.
function GraphCard({ task, onCorrect, onWrong }: Props) {
  const isBuild = task.mode === "build";
  // Level 2 and 3 column graphs: drag each bar's top instead of tapping + and −.
  const level = useLessonLevel();
  const dragBars = dragBarsAt(level, task);
  // Level 4 builds with hidden targets (weekly quizzes and tests): the plain frequency table sits beside the
  // narrowed graph, with no ticks, so the bars are checked against the scale and Check stays on an iPad screen.
  const plainTableBeside = dragBars && level === STATISTICA_L4_HANDS_ON_LEVEL && task.mode === "build" && Boolean(task.hideBuildTargets && task.sourceFrequencies?.length);
  const typed = typedGraphRead(level, task) || typedCountRead(level, task);
  const buildStep = task.buildStep ?? 1;
  const rows = Math.max(1, ...task.categories.map((c) => c.count));
  const [built, setBuilt] = useState<number[]>(() => task.categories.map(() => 0));
  const [chosen, setChosen] = useState<string | null>(null);
  const [settled, setSettled] = useState(false);

  function add(i: number, delta: number) {
    if (settled) return;
    setBuilt((b) => b.map((v, j) => (j === i ? Math.max(0, Math.min(rows, v + delta)) : v)));
  }
  function submitBuild() {
    if (settled) return;
    setSettled(true);
    const ok = task.categories.every((c, i) => built[i] === c.count);
    if (ok) { onCorrect(JSON.stringify(built)); return; }
    // Level 4 reads each row "Stall 1: 15" in both answers, so the label and its number don't run together.
    if (level === STATISTICA_L4_HANDS_ON_LEVEL) {
      const rowsText = (counts: number[]) => task.categories.map((c, i) => `${c.label}: ${counts[i]}`).join(", ");
      onWrong(rowsText(built), rowsText(task.categories.map((c) => c.count)));
      return;
    }
    onWrong(task.categories.map((c, i) => `${c.label} ${built[i]}`).join(", "));
  }
  // Level 1-3 counts and Levels 4-6 graph reads that work out a number: typed, then marked as the matching choice.
  function submitTyped(text: string) {
    if (settled || !text.trim()) return;
    setSettled(true);
    const option = optionForTyped(text, task.options ?? []);
    if (option && (task.correctOptionIds ?? []).includes(option.id)) onCorrect(option.id); else onWrong(option?.id ?? text);
  }
  function submitOption() {
    if (settled || !chosen) return;
    setSettled(true);
    if ((task.correctOptionIds ?? []).includes(chosen)) onCorrect(chosen); else onWrong(chosen);
  }

  const plot = (
    <StatisticaPlot
      categories={task.categories}
      display={task.display}
      title={task.title}
      values={isBuild ? built : undefined}
      footer={isBuild ? (cat, i) => (
        <>
          {!task.hideBuildTargets ? <div className={`mt-1 text-[11px] font-black ${built[i] === cat.count ? "text-emerald-300" : "text-amber-300"}`}>aim {cat.count}</div> : null}
          <div className="mt-1 flex gap-1">
            <button type="button" onClick={() => add(i, -buildStep)} disabled={settled} aria-label={`remove ${buildStep} from ${cat.label}`} className="grid h-7 w-7 place-items-center rounded-md border border-white/15 bg-white/5 text-white/70 transition hover:bg-white/10 disabled:opacity-40"><Minus className="h-3.5 w-3.5" /></button>
            <button type="button" onClick={() => add(i, buildStep)} disabled={settled} aria-label={`add ${buildStep} to ${cat.label}`} className="grid h-7 w-10 place-items-center rounded-md border border-[#f2bc45]/55 bg-[#f2bc45]/15 text-base font-black text-[#fff0c7] transition hover:bg-[#f2bc45]/25 disabled:opacity-40">{buildStep > 1 ? `+${buildStep}` : "+"}</button>
          </div>
        </>
      ) : undefined}
    />
  );
  // Level 1 picture graphs: the answers and Check sit beside the graph, so they stay on an iPad screen.
  const beside = level === 1 && !dragBars && !typed;
  const answers = isBuild ? (
    <div className="flex justify-center"><SubmitButton disabled={settled} onClick={submitBuild} /></div>
  ) : typed ? null : (
    <>
      <div className={beside ? "grid gap-3" : "mx-auto grid max-w-lg gap-2"} style={beside ? undefined : { gridTemplateColumns: `repeat(${task.options?.length ?? 2}, minmax(0,1fr))` }}>
        {task.options?.map((option) => (
          <div key={option.id} className="relative">
            <button type="button" onClick={() => !settled && setChosen(option.id)} className={["w-full rounded-lg border-2 px-2 py-2 pr-8 text-center font-black transition", beside ? "min-h-14 text-base" : "min-h-11 text-sm", chosen === option.id ? "border-[#f06b64] bg-[#fff0df] text-[#5b2e27] ring-2 ring-[#f2bc45]/55" : "border-[#b9caaa] bg-[#fffaf0] text-[#244531] hover:border-[#f06b64]"].join(" ")}>{option.label}</button>
            <OptionReadAloudButton text={option.label} className="absolute right-1 top-1/2 -translate-y-1/2 scale-90" />
          </div>
        ))}
      </div>
      <div className="flex justify-center"><SubmitButton disabled={settled || !chosen} onClick={submitOption} /></div>
    </>
  );

  return (
    <div className="space-y-4">
      <TaskHeading prompt={task.prompt} speech={task.speakText === task.prompt ? task.prompt : `${task.prompt}. ${task.speakText}`} />

      {isBuild && task.sourceObservations?.length ? (
        <div className="mx-auto max-w-lg rounded-xl border-2 border-[#b9caaa] bg-[#fffaf0] p-3 text-[#244531]">
          <div className="mb-2 flex items-center justify-between gap-3">
            <span className="text-xs font-black uppercase tracking-[0.12em]">Raw observations</span>
            <OptionReadAloudButton text={`Raw observations: ${task.sourceObservations.join(", ")}`} className="shrink-0" />
          </div>
          <div className="flex flex-wrap justify-center gap-1.5">
            {task.sourceObservations.map((observation, observationIndex) => (
              <span key={`${observation}-${observationIndex}`} className="grid h-9 min-w-9 place-items-center rounded-md border border-[#b9caaa] bg-white px-2 text-sm font-black">
                {observation}
              </span>
            ))}
          </div>
        </div>
      ) : null}

      {isBuild && task.sourceFrequencies?.length && !plainTableBeside ? (
        <div className="mx-auto max-w-lg overflow-hidden rounded-xl border-2 border-[#b9caaa] bg-[#fffaf0] text-[#244531]">
          <div className="grid grid-cols-[1fr_auto] bg-[#e7f0e2] px-4 py-2 text-xs font-black uppercase tracking-[0.12em]"><span>Category</span><span>Frequency</span></div>
          {task.sourceFrequencies.map((row) => (
            <div key={row.label} className="grid grid-cols-[1fr_auto] border-t border-[#d7dfd2] px-4 py-2 text-sm font-bold"><span>{row.label}</span><span className="tabular-nums">{row.count}</span></div>
          ))}
        </div>
      ) : null}

      {dragBars ? (
        <>
          {/* Levels 4-6: the graph fills the card with the frequency table beside it. */}
          <div className={level !== null && level >= 4 ? "grid items-center gap-4 lg:grid-cols-[minmax(0,1fr)_260px]" : "flex flex-wrap items-start justify-center gap-4"}>
            <StatisticaPlot categories={task.categories} display={task.display} values={built} axisStep={buildAxisStep(level, task.buildStep)} dense={plainTableBeside}
              dragBars={{ step: buildStep, disabled: settled, onChange: (index, value) => setBuilt((b) => b.map((v, j) => (j === index ? value : v))) }} />
            {!task.hideBuildTargets ? <FrequencyTable categories={task.categories} built={built} /> : plainTableBeside ? <FrequencyTable categories={task.categories} built={built} ticks={false} /> : null}
          </div>
          <p className="text-center text-sm font-bold text-[#496253]">{buildStep > 1
            ? `Drag the top of each bar up to its value. Each grid line is ${buildStep}, and the bar clicks onto every ${buildStep}.`
            : "Drag the top of each bar up. It clicks onto whole numbers and shows the number as you go."}</p>
        </>
      ) : typed ? (
        // A number read off the graph is typed beside it.
        <div className="grid items-center gap-4 lg:grid-cols-[minmax(0,1fr)_280px]">
          {/* Level 4 columns are narrowed here so the graph never runs under the answer box. */}
          <StatisticaPlot categories={task.categories} display={task.display} title={task.title} dense={level === STATISTICA_L4_HANDS_ON_LEVEL} />
          <SlimTypedAnswer tone="statistica" label="Type your answer" units={[""]} ready={!settled} waitingNote="" onSubmit={([typed]) => submitTyped(typed ?? "")} />
        </div>
      ) : beside ? (
        <div className="grid items-center gap-5 lg:grid-cols-[minmax(0,1fr)_300px]">
          {plot}
          <div className="space-y-4">{answers}</div>
        </div>
      ) : plot}

      {beside ? null : answers}
    </div>
  );
}

/** The build's frequency table. In a lesson a row lights with a tick once its bar matches it; `ticks={false}` and weekly quizzes never tick (L2-ST-J01). */
function FrequencyTable({ categories, built, ticks = true }: { categories: Task["categories"]; built: number[]; ticks?: boolean }) {
  const quizPicks = useQuizPicks();
  return (
    <div className="w-full max-w-[260px] overflow-hidden rounded-xl border-2 border-[#b9caaa] bg-[#fffaf0] text-[#244531]" data-frequency-table>
      <div className="grid grid-cols-[1fr_auto] bg-[#e7f0e2] px-4 py-2 text-xs font-black uppercase tracking-[0.12em]"><span>Frequency table</span><span /></div>
      {categories.map((cat, i) => {
        const matched = ticks && !quizPicks && built[i] === cat.count;
        return (
          <div key={cat.id} data-row-matched={matched || undefined} className={`grid grid-cols-[1fr_auto_1.5rem] items-center gap-2 border-t border-[#d7dfd2] px-4 py-2 text-base font-bold transition-colors ${matched ? "bg-emerald-50" : ""}`}>
            <span className="flex items-center gap-2"><span className="h-3 w-3 shrink-0 rounded-sm" style={{ background: cat.color }} />{cat.label}</span>
            <span className="tabular-nums">{cat.count}</span>
            {matched ? <Check className="h-5 w-5 text-emerald-600" aria-label="matches" /> : <span />}
          </div>
        );
      })}
    </div>
  );
}

function SubmitButton({ disabled, onClick }: { disabled: boolean; onClick: () => void }) {
  return <button type="button" onClick={onClick} disabled={disabled} className="flex h-12 items-center gap-2 rounded-lg bg-[#c74f4b] px-7 font-black text-white shadow-md transition hover:bg-[#a93f3c] active:scale-95 disabled:opacity-40"><Check className="h-5 w-5" /> Check</button>;
}
