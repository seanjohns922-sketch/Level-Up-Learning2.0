"use client";

import AustralianCoin from "./AustralianCoin";

import { useEffect, useRef, useState } from "react";
import { Play } from "lucide-react";
import ReadAloudBtn from "@/components/ReadAloudBtn";
import OptionReadAloudButton from "@/components/OptionReadAloudButton";
import { MathFormattedText } from "@/components/FractionText";
import type { PracticeTask } from "@/data/activities/year1/practice-task";
import { useLessonLevel } from "@/lib/level1-look";

type Task = Extract<PracticeTask, { kind: "chanceAutoTally" }>;
type Tally = Record<string, number>;

const FRAME = "#6d3f9c";
const INK = "#2c2140";
const cap = (word: string) => word.charAt(0).toUpperCase() + word.slice(1);

function pt(cx: number, cy: number, r: number, deg: number): [number, number] {
  const a = ((deg - 90) * Math.PI) / 180;
  return [cx + r * Math.cos(a), cy + r * Math.sin(a)];
}

function TallyGroup({ n }: { n: number }) {
  return (
    <svg viewBox="0 0 34 34" className="h-7 w-7" aria-hidden="true">
      {Array.from({ length: Math.min(n, 4) }, (_, i) => (
        <line key={i} x1={5 + i * 7} y1={4} x2={5 + i * 7} y2={30} stroke={FRAME} strokeWidth={2.6} strokeLinecap="round" />
      ))}
      {n >= 5 ? <line x1={2} y1={30} x2={32} y2={4} stroke="#e05a52" strokeWidth={2.8} strokeLinecap="round" /> : null}
    </svg>
  );
}

function TallyMarks({ n }: { n: number }) {
  const groups: number[] = [];
  let left = n;
  while (left > 0) { groups.push(Math.min(5, left)); left -= 5; }
  return <div className="flex min-h-[28px] flex-wrap items-center gap-1">{groups.map((g, i) => <TallyGroup key={i} n={g} />)}</div>;
}

const DIE_PIPS: Record<number, ReadonlyArray<[number, number]>> = {
  1: [[0.5, 0.5]], 2: [[0.3, 0.3], [0.7, 0.7]], 3: [[0.3, 0.3], [0.5, 0.5], [0.7, 0.7]],
  4: [[0.32, 0.32], [0.68, 0.32], [0.32, 0.68], [0.68, 0.68]],
  5: [[0.32, 0.32], [0.68, 0.32], [0.5, 0.5], [0.32, 0.68], [0.68, 0.68]],
  6: [[0.32, 0.28], [0.68, 0.28], [0.32, 0.5], [0.68, 0.5], [0.32, 0.72], [0.68, 0.72]],
};

function ToolFace({ tool, current, rotation, draw }: { tool: string; current: string | null; rotation: number; draw: string[] }) {
  if (tool === "die") {
    const face = Number(current) || 1;
    const pips = DIE_PIPS[Math.min(Math.max(face, 1), 6)] ?? DIE_PIPS[1]!;
    return (
      <svg viewBox="0 0 140 140" width="130" height="130" role="img" aria-label="Die"><rect x={10} y={10} width={120} height={120} rx={22} fill="#fff" stroke={FRAME} strokeWidth={4} />{pips.map(([px, py], i) => <circle key={i} cx={10 + px * 120} cy={10 + py * 120} r={9} fill={INK} />)}</svg>
    );
  }
  if (tool === "coin") {
    return (
      <AustralianCoin side={current==='tails'?'tails':'heads'} size={130}/>
    );
  }
  const n = Math.max(draw.length, 1);
  const wedgeAngle = 360 / n;
  const cx = 75, cy = 75, r = 62;
  return (
    <svg viewBox="0 0 150 164" width="140" height="153" role="img" aria-label="Spinner">
      <g style={{ transition: "transform 0.16s linear", transform: `rotate(${rotation}deg)`, transformOrigin: `${cx}px ${cy}px` }}>
        {draw.map((colour, i) => {
          const [x0, y0] = pt(cx, cy, r, i * wedgeAngle);
          const [x1, y1] = pt(cx, cy, r, (i + 1) * wedgeAngle);
          return <path key={i} d={`M ${cx} ${cy} L ${x0.toFixed(2)} ${y0.toFixed(2)} A ${r} ${r} 0 ${wedgeAngle > 180 ? 1 : 0} 1 ${x1.toFixed(2)} ${y1.toFixed(2)} Z`} fill={colour} stroke="#fff" strokeWidth={2} />;
        })}
        <circle cx={cx} cy={cy} r={r} fill="none" stroke={FRAME} strokeWidth={3} />
      </g>
      <path d={`M ${cx} ${cy - r - 7} l -8 14 l 16 0 z`} fill={INK} />
      <circle cx={cx} cy={cy} r={6} fill={INK} />
    </svg>
  );
}

/** [onTap]: a hand-recorded run (Level 4 Week 6): each row is a button that adds one tally mark. */
function TallyTable({ labels, tally, title, onTap, active = false }: { labels: Task["labels"]; tally: Tally; title?: string; onTap?: (key: string) => void; active?: boolean }) {
  return (
    <div className={`rounded-lg border bg-white p-3 ${active ? "border-[#6d3f9c] ring-2 ring-[#6d3f9c]/30" : "border-[#e4d8f5]"}`}>
      {title ? <div className="mb-2 text-xs font-black uppercase tracking-wide text-[#6d3f9c]">{title}</div> : null}
      <div className="space-y-1.5">
        {labels.map((l) => {
          const row = (
            <>
              <span className="flex min-w-[70px] items-center gap-1.5 font-black text-[#3a2f52]">
                {l.colour ? <span className="inline-block h-3.5 w-3.5 rounded-full border border-white shadow" style={{ background: l.colour }} /> : null}
                <span className="capitalize">{l.name}</span>
              </span>
              <TallyMarks n={tally[l.key] ?? 0} />
              <span className="ml-auto font-mono text-base font-black tabular-nums text-[#6d3f9c]">{tally[l.key] ?? 0}</span>
            </>
          );
          return onTap ? (
            <button key={l.key} type="button" onClick={() => onTap(l.key)} aria-label={`Add a tally mark for ${l.name}`} data-tally-row={l.name}
              className="flex min-h-11 w-full items-center gap-2 rounded-lg border-2 border-[#e0d3f2] px-2 text-left transition hover:border-[#6d3f9c] active:scale-[0.99]">{row}</button>
          ) : (
            <div key={l.key} className="flex items-center gap-2">{row}</div>
          );
        })}
      </div>
    </div>
  );
}

/** "Will two trials give exactly the same tally?": the child's prediction, in words. */
const MATCH_PREDICTIONS = { no: "No — the tallies will be different", yes: "Yes — the tallies will be exactly the same" } as const;

/**
 * How often two runs of `spins` give exactly the same tally: the sum, over every possible tally, of its
 * chance squared. A coin flipped 10 times matches about 1 time in 6; a die rolled 10 times about 1 in 860.
 */
export function tallyMatchChance(chances: number[], spins: number): number {
  const factorial = (n: number): number => (n <= 1 ? 1 : n * factorial(n - 1));
  let ways = new Map<number, number>([[0, 1]]);
  for (const chance of chances) {
    const next = new Map<number, number>();
    for (const [used, value] of ways) {
      for (let count = 0; used + count <= spins; count += 1) {
        const term = chance ** count / factorial(count);
        next.set(used + count, (next.get(used + count) ?? 0) + value * term * term);
      }
    }
    ways = next;
  }
  return (ways.get(spins) ?? 0) * factorial(spins) ** 2;
}

/** The luck note on "Will two trials match?", true to this tool: usually they don't, and how rarely they do. */
export function matchLuckNote(matched: boolean, chance: number): string {
  const oneIn = Math.round(1 / Math.max(chance, 1e-9));
  const rarity = oneIn > 100 ? "A match almost never happens: less than 1 time in 100." : `A match happens only about 1 time in ${oneIn}.`;
  return matched
    ? `These two trials matched! ${rarity} So this time it was luck.`
    : `Usually they don't match. ${rarity}`;
}

/** 0 to count − 1 in a random order. */
function shuffledIndexes(count: number): number[] {
  const order = Array.from({ length: count }, (_, index) => index);
  for (let index = count - 1; index > 0; index -= 1) {
    const swap = Math.floor(Math.random() * (index + 1));
    [order[index], order[swap]] = [order[swap]!, order[index]!];
  }
  return order;
}

/** The keys of whatever came up most in one run (more than one when they tied). */
function runTopKeys(labels: Task["labels"], tally: Tally): string[] {
  const max = Math.max(...labels.map((l) => tally[l.key] ?? 0));
  return labels.filter((l) => (tally[l.key] ?? 0) === max).map((l) => l.key);
}

/** What came up most in one run, said without marking it: "In this run, Red came up most." */
function runTopLine(labels: Task["labels"], tally: Tally): string {
  const top = runTopKeys(labels, tally).map((key) => labels.find((l) => l.key === key)!.name);
  return top.length === 1 ? `In this run, ${top[0]} came up most.` : `In this run, ${top.join(" and ")} tied for most.`;
}

export default function ChanceAutoTallyCard({ task, onCorrect, onWrong, assessmentMode = false }: { task: Task; onCorrect: (response?: string) => void; onWrong: (answer?: string, correctAnswer?: string, explanation?: string) => void; assessmentMode?: boolean }) {
  const { tool, draw, labels, spins, mode } = task;
  const trials = mode === "compareTrials" || mode === "compareFrequencies" || mode === "predictMatch" ? 2 : 1;

  const isPredict = mode === "predictMatch" || mode === "predictMost";
  // Levels 4 and 5 mark "which colour will come up most?" against the spinner's parts, not the luck of
  // one run: the best prediction is the colour with the most parts, even when a run misses it
  // (Level 5 CH5-05; L4-CH-04).
  const lessonLevel = useLessonLevel();
  const markDesign = (lessonLevel === 4 || lessonLevel === 5) && mode === "predictMost";
  // Level 5 lessons only: the released tests keep their choices and recorded responses.
  const level5 = lessonLevel === 5 && !assessmentMode;
  const [choiceOrder] = useState(() => ({ frequency: shuffledIndexes(4), interpretation: shuffledIndexes(4) }));
  const byHand = Boolean(task.recordByHand);
  const [phase, setPhase] = useState<"ready" | "predict" | "running" | "recording" | "answer" | "interpret" | "reveal">(isPredict ? "predict" : byHand ? "recording" : "ready");
  // A hand-recorded run: the result of the latest spin, waiting for its tally mark, and the marks made so far.
  const [pending, setPending] = useState<string | null>(null);
  const [recorded, setRecorded] = useState(0);
  const [tapNote, setTapNote] = useState<string | null>(null);
  const [tallies, setTallies] = useState<Tally[]>(() => Array.from({ length: trials }, () => ({})));
  const [current, setCurrent] = useState<string | null>(null);
  const [rotation, setRotation] = useState(0);
  const [settled, setSettled] = useState(false);
  const [prediction, setPrediction] = useState<string | null>(null);
  const [predictionRight, setPredictionRight] = useState(false);
  const timers = useRef<number[]>([]);
  useEffect(() => () => { timers.current.forEach((id) => { window.clearTimeout(id); window.clearInterval(id); }); }, []);

  const actionWord = tool === "coin" ? "flip" : tool === "die" ? "roll" : "spin";
  const trialsIdentical = () => labels.every((l) => (tallies[0]![l.key] ?? 0) === (tallies[1]![l.key] ?? 0));

  function run(from: "ready" | "predict") {
    if (phase !== from) return;
    setPhase("running");
    const total = spins * trials;
    let step = 0;
    const iv = window.setInterval(() => {
      const trial = Math.floor(step / spins);
      const key = draw[Math.floor(Math.random() * draw.length)]!;
      setCurrent(key);
      setRotation((rot) => rot + 120 + Math.floor(Math.random() * 240));
      setTallies((ts) => { const copy = ts.map((m) => ({ ...m })); copy[trial]![key] = (copy[trial]![key] ?? 0) + 1; return copy; });
      step += 1;
      if (step >= total) { window.clearInterval(iv); setCurrent(null); setPhase(isPredict ? "reveal" : "answer"); }
    }, 170);
    timers.current.push(iv);
  }

  function predict(value: string) {
    if (phase !== "predict") return;
    setPrediction(value);
    if (byHand) setPhase("recording");
    else run("predict");
  }

  /** One spin of a hand-recorded run: the result waits until the child taps its tally row. */
  function spinOnce() {
    if (phase !== "recording" || pending) return;
    const key = draw[Math.floor(Math.random() * draw.length)]!;
    setCurrent(key);
    setRotation((rot) => rot + 120 + Math.floor(Math.random() * 240));
    setPending(key);
    setTapNote(null);
  }

  function tapTally(key: string) {
    if (phase !== "recording" || !pending) return;
    if (key !== pending) {
      setTapNote(`That ${actionWord} landed on ${nameOf(pending)}. Tap ${nameOf(pending)}'s row.`);
      return;
    }
    const trial = Math.floor(recorded / spins);
    setTallies((ts) => { const copy = ts.map((m) => ({ ...m })); copy[trial]![key] = (copy[trial]![key] ?? 0) + 1; return copy; });
    setPending(null);
    setTapNote(null);
    const next = recorded + 1;
    setRecorded(next);
    if (next >= spins * trials) { setCurrent(null); setPhase(isPredict ? "reveal" : "answer"); }
  }
  const recordingTrial = Math.min(trials - 1, Math.floor(recorded / spins));

  function checkPrediction() {
    if (settled) return;
    setSettled(true);
    let wasRight: boolean;
    let correctAnswer: string;
    if (markDesign) {
      const parts = (key: string) => draw.filter((k) => k === key).length;
      const best = labels.reduce((top, l) => (parts(l.key) > parts(top.key) ? l : top), labels[0]!);
      wasRight = prediction === best.key;
      correctAnswer = best.name;
    } else if (mode === "predictMost") {
      const counts = labels.map((l) => tallies[0]![l.key] ?? 0);
      const max = Math.max(...counts);
      wasRight = (tallies[0]![prediction ?? ""] ?? -1) === max;
      const topKey = labels.find((l) => (tallies[0]![l.key] ?? 0) === max)?.key ?? "";
      correctAnswer = nameOf(topKey);
    } else {
      // Marked against what is likely, not the luck of this run: two runs of the same experiment are
      // rarely exactly the same, so "different" is the sensible prediction even when these two matched.
      wasRight = prediction === "no";
      correctAnswer = MATCH_PREDICTIONS.no;
    }
    // The child's prediction, in words.
    const response = markDesign || mode === "predictMost" ? nameOf(prediction ?? "") : MATCH_PREDICTIONS[prediction === "yes" ? "yes" : "no"];
    setPredictionRight(wasRight);
    if (wasRight) onCorrect(response); else onWrong(response, correctAnswer);
  }

  // Grading
  const nameOf = (key: string) => labels.find((l) => l.key === key)?.name ?? "that one";
  function answerMostLeast(key: string) {
    if (settled) return;
    setSettled(true);
    const counts = labels.map((l) => tallies[0]![l.key] ?? 0);
    const target = mode === "least" ? Math.min(...counts) : Math.max(...counts);
    const ok = (tallies[0]![key] ?? 0) === target;
    const correctKey = labels.find((l) => (tallies[0]![l.key] ?? 0) === target)?.key ?? key;
    if (ok) onCorrect(nameOf(key)); else onWrong(nameOf(key), nameOf(correctKey));
  }
  function answerCompare(id: string) {
    if (settled) return;
    setSettled(true);
    const identical = labels.every((l) => (tallies[0]![l.key] ?? 0) === (tallies[1]![l.key] ?? 0));
    const correctId = identical ? "identical" : "varied";
    const correctLabel = compareOptions.find((option) => option.id === correctId)?.label ?? correctId;
    const chosen = compareOptions.find((option) => option.id === id)?.label ?? id;
    if (id === correctId) onCorrect(chosen); else onWrong(chosen, correctLabel);
  }

  const comparisonOutcome = labels[0]!;
  const trialOneCount = tallies[0]?.[comparisonOutcome.key] ?? 0;
  const trialTwoCount = tallies[1]?.[comparisonOutcome.key] ?? 0;
  const frequencyComparisonId = trialOneCount > trialTwoCount ? "trial-1" : trialTwoCount > trialOneCount ? "trial-2" : "equal";

  function answerFrequencyComparison(id: string) {
    if (settled) return;
    if (id === frequencyComparisonId) {
      setPhase("interpret");
      return;
    }
    // A wrong first step ends the card (Sean, LATER-091): the sheet shows the right comparison and the worked
    // line from the child's own two trials, then Next. The later step is not asked.
    setSettled(true);
    onWrong(frequencyOptions.find((option) => option.id === id)?.label ?? id, frequencyCorrectLabel, frequencyWorkedLine);
  }

  function answerInterpretation(id: string) {
    if (settled) return;
    setSettled(true);
    const chosen = interpretationOptions.find((option) => option.id === id)?.label ?? id;
    if (id === "variation") onCorrect(chosen);
    else onWrong(chosen, interpretationOptions.find((option) => option.id === "variation")?.label);
  }

  const compareOptions = [
    { id: "varied", label: "No — the two results were different" },
    { id: "identical", label: "Yes — the two trials were exactly the same" },
    { id: "wrong", label: "One of the trials must be wrong" },
    { id: "broken", label: `The ${tool} is broken` },
  ];
  // Level 5 (CH5-17): the choices do not write the fractions out, the right conclusion is no longer
  // or first than the others, and each step's choices are shuffled once.
  const frequencyOptions = level5
    ? [
        { id: "trial-1", label: "Trial 1's relative frequency is greater" },
        { id: "trial-2", label: "Trial 2's relative frequency is greater" },
        { id: "equal", label: "The two relative frequencies are equal" },
        { id: "cannot", label: "Trials with different results can't be compared" },
      ]
    : [
        { id: "trial-1", label: `Trial 1 has the greater relative frequency: ${trialOneCount}/${spins} > ${trialTwoCount}/${spins}` },
        { id: "trial-2", label: `Trial 2 has the greater relative frequency: ${trialTwoCount}/${spins} > ${trialOneCount}/${spins}` },
        { id: "equal", label: `The relative frequencies are equal: ${trialOneCount}/${spins} = ${trialTwoCount}/${spins}` },
        { id: "cannot", label: "The trials cannot be compared because their results are different" },
      ];
  const outcomeWord = comparisonOutcome.name.toLowerCase();
  const interpretationOptions = level5
    ? [
        { id: "variation", label: "Fair repeated trials can give different frequencies" },
        { id: "forever", label: `More ${outcomeWord} in one trial proves ${outcomeWord} is more likely` },
        { id: "exact", label: `A fair ${tool} gives the same frequencies every time` },
        { id: "invalid", label: "Different frequencies prove one trial was invalid" },
      ]
    : [
        { id: "variation", label: "Repeated trials can have different relative frequencies even when the chance process stays fair" },
        { id: "forever", label: `The trial with more ${outcomeWord} proves that outcome will be more likely forever` },
        { id: "exact", label: `A fair ${tool} must produce exactly the same frequencies in every experiment` },
        { id: "invalid", label: "Different frequencies prove that one of the experiments was invalid" },
      ];
  const shownFrequencyOptions = level5 ? choiceOrder.frequency.map((index) => frequencyOptions[index]!) : frequencyOptions;
  const shownInterpretationOptions = level5 ? choiceOrder.interpretation.map((index) => interpretationOptions[index]!) : interpretationOptions;
  // The wrong sheet's right answer still shows the working: "Trial 1's relative frequency is greater: 12/20 > 9/20".
  const frequencyWorking = frequencyComparisonId === "equal"
    ? `${trialOneCount}/${spins} = ${trialTwoCount}/${spins}`
    : frequencyComparisonId === "trial-1" ? `${trialOneCount}/${spins} > ${trialTwoCount}/${spins}` : `${trialTwoCount}/${spins} > ${trialOneCount}/${spins}`;
  const frequencyCorrectLabel = `${frequencyOptions.find((option) => option.id === frequencyComparisonId)?.label}${level5 ? `: ${frequencyWorking}` : ""}`;
  // "Heads came up 7 times out of 20 in Trial 1 (7/20) and 4 times out of 20 in Trial 2 (4/20), so Trial 1's is greater."
  const frequencyWorkedLine = `${comparisonOutcome.name} came up ${trialOneCount} times out of ${spins} in Trial 1 (${trialOneCount}/${spins}) and ${trialTwoCount} times out of ${spins} in Trial 2 (${trialTwoCount}/${spins}), so ${frequencyComparisonId === "equal" ? "the two relative frequencies are equal" : `Trial ${frequencyComparisonId === "trial-1" ? 1 : 2}'s relative frequency is greater`}.`;
  const question = mode === "least"
    ? "Which came up the fewest times?"
    : mode === "compareTrials"
      ? "Did the two trials come out exactly the same?"
      : mode === "compareFrequencies"
        ? `Which statement correctly compares the relative frequency of ${comparisonOutcome.name.toLowerCase()}?`
        : task.question ?? "Which came up the most often?";

  return (
    <div className="space-y-4">
      <div className="flex items-start gap-2">
        <h2 className="text-xl font-extrabold leading-tight text-foreground md:text-2xl">{task.prompt}</h2>
        <ReadAloudBtn text={task.prompt} />
      </div>

      <div className="grid gap-4 sm:grid-cols-[auto_1fr] sm:items-start">
        <div className="flex flex-col items-center gap-3 rounded-xl border border-[#e4d8f5] bg-[#faf7ff] p-4">
          <div className={phase === "running" ? "animate-pulse" : ""}>
            <ToolFace tool={tool} current={current} rotation={rotation} draw={draw} />
          </div>
          {byHand && phase === "recording" ? (
            <button type="button" onClick={spinOnce} disabled={Boolean(pending)} className="flex h-11 items-center gap-2 rounded-lg bg-[#6d3f9c] px-5 font-black text-white shadow-md transition hover:bg-[#5a3183] active:scale-95 disabled:opacity-40">
              <Play className="h-5 w-5" /> {cap(actionWord)} ({Math.min(recorded + 1, spins * trials)} of {spins * trials})
            </button>
          ) : isPredict ? (
            <span className="text-sm font-bold text-[#6b6280]">{phase === "running" ? "Running…" : phase === "predict" ? "Predict first" : "Experiment run"}</span>
          ) : (
            <button type="button" onClick={() => run("ready")} disabled={phase !== "ready"} className="flex h-11 items-center gap-2 rounded-lg bg-[#6d3f9c] px-5 font-black text-white shadow-md transition hover:bg-[#5a3183] active:scale-95 disabled:opacity-40">
              <Play className="h-5 w-5" /> {phase === "ready" ? `Auto-${actionWord} ${spins}${trials > 1 ? ` × ${trials}` : ""}` : phase === "running" ? "Running…" : "Done"}
            </button>
          )}
        </div>

        <div className="space-y-3">
          {trials > 1 ? (
            <div className="grid gap-3 sm:grid-cols-2">
              {[0, 1].map((trial) => {
                const recording = byHand && phase === "recording" && recordingTrial === trial;
                return <TallyTable key={trial} labels={labels} tally={tallies[trial]!} title={`Trial ${trial + 1}`} active={recording} onTap={recording ? tapTally : undefined} />;
              })}
            </div>
          ) : (
            <TallyTable labels={labels} tally={tallies[0]!} active={byHand && phase === "recording"} onTap={byHand && phase === "recording" ? tapTally : undefined} />
          )}

          {phase === "predict" ? (
            mode === "predictMost" ? (
              <div className="space-y-2">
                <div className="flex items-start gap-2">
                  <p className="text-lg font-black text-[#3a2f52]">First, predict: which colour will come up most?</p>
                  <ReadAloudBtn text="First, predict: which colour will come up most?" />
                </div>
                <div className="grid gap-2 sm:grid-cols-2">
                  {labels.map((l) => (
                    <button key={l.key} type="button" onClick={() => predict(l.key)} className="flex items-center justify-between gap-2 rounded-lg border-2 border-[#e0d3f2] bg-white px-4 py-3 text-left font-black text-[#3a2f52] transition hover:border-[#6d3f9c]">
                      <span className="flex items-center gap-2">{l.colour ? <span className="inline-block h-4 w-4 rounded-full border border-white shadow" style={{ background: l.colour }} /> : null}<span className="capitalize">{l.name}</span></span>
                      <OptionReadAloudButton text={l.name} />
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              <div className="space-y-2">
                <div className="flex items-start gap-2">
                  <p className="text-lg font-black text-[#3a2f52]">First, predict: will the two trials give exactly the same tally?</p>
                  <ReadAloudBtn text="First, predict: will the two trials give exactly the same tally?" />
                </div>
                <div className="grid gap-2 sm:grid-cols-2">
                  {(["no", "yes"] as const).map((id) => [id, MATCH_PREDICTIONS[id]] as const).map(([id, label]) => (
                    <button key={id} type="button" onClick={() => predict(id)} className="flex items-center justify-between gap-3 rounded-lg border-2 border-[#e0d3f2] bg-white px-4 py-3 text-left font-black text-[#3a2f52] transition hover:border-[#6d3f9c]">
                      <span>{label}</span>
                      <OptionReadAloudButton text={label} />
                    </button>
                  ))}
                </div>
              </div>
            )
          ) : phase === "reveal" ? (
            <div className="space-y-2">
              <p className="text-lg font-black text-[#3a2f52]">
                {mode === "predictMost"
                  ? <>You predicted <span className="capitalize text-[#6d3f9c]">{labels.find((l) => l.key === prediction)?.name ?? prediction}</span> would come up most.</>
                  : <>You predicted the trials would be <span className="text-[#6d3f9c]">{prediction === "yes" ? "the same" : "different"}</span>.</>}
              </p>
              {markDesign ? <p className="text-base font-bold text-[#5a416f]">{runTopLine(labels, tallies[0]!)}</p> : null}
              {/* "Will they match?" is marked on what is likely: a rare exact match is said to be luck. */}
              {mode === "predictMatch" && settled ? (
                <p className={`rounded-lg px-3 py-2 text-base font-black ${predictionRight ? "bg-[#e9f7ee] text-[#1d6b3a]" : "bg-[#fdf0f0] text-[#9a2f2f]"}`}>
                  {matchLuckNote(trialsIdentical(), tallyMatchChance(labels.map((l) => draw.filter((key) => key === l.key).length / draw.length), spins))}
                </p>
              ) : null}
              {/* Why the prediction was right, even when this run came out differently. */}
              {markDesign && settled && predictionRight && task.feedback?.correct ? (
                <p className="rounded-lg bg-[#e9f7ee] px-3 py-2 text-base font-black text-[#1d6b3a]">
                  {task.feedback.correct}{runTopKeys(labels, tallies[0]!).join() === prediction ? "" : " This run came out differently, and that is luck."}
                </p>
              ) : null}
              <button type="button" disabled={settled} onClick={checkPrediction} className="flex h-11 items-center gap-2 rounded-lg bg-[#6d3f9c] px-5 font-black text-white shadow-md transition hover:bg-[#5a3183] active:scale-95 disabled:opacity-40">
                See if I was right
              </button>
            </div>
          ) : phase === "answer" ? (
            <div className="space-y-2">
              <div className="flex items-start gap-2">
                <p className="text-lg font-black text-[#3a2f52]">{question}</p>
                <ReadAloudBtn text={question} />
              </div>
              {mode === "compareTrials" ? (
                <div className="grid gap-2">
                  {compareOptions.map((o) => (
                    <button key={o.id} type="button" disabled={settled} onClick={() => answerCompare(o.id)} className="flex items-center justify-between gap-3 rounded-lg border-2 border-[#e0d3f2] bg-white px-4 py-3 text-left font-black text-[#3a2f52] transition hover:border-[#6d3f9c] disabled:opacity-60">
                      <span>{o.label}</span>
                      <OptionReadAloudButton text={o.label} />
                    </button>
                  ))}
                </div>
              ) : mode === "compareFrequencies" ? (
                <div className="space-y-3">
                  <div className="text-xs font-black uppercase tracking-[0.16em] text-[#8d4a96]">Analysis 1 of 2</div>
                  <div className="grid gap-2">
                    {shownFrequencyOptions.map((option) => (
                      <button key={option.id} type="button" disabled={settled} onClick={() => answerFrequencyComparison(option.id)} className="flex min-h-16 items-center justify-between gap-3 rounded-lg border-2 border-[#e0d3f2] bg-white px-4 py-3 text-left font-black text-[#3a2f52] transition hover:border-[#6d3f9c] disabled:opacity-60">
                        <span><MathFormattedText text={option.label} fractionSize="md" /></span>
                        <OptionReadAloudButton text={option.label} />
                      </button>
                    ))}
                  </div>
                </div>
              ) : (
                <div className="grid gap-2 sm:grid-cols-2">
                  {labels.map((l) => (
                    <button key={l.key} type="button" disabled={settled} onClick={() => answerMostLeast(l.key)} className="flex items-center justify-between gap-2 rounded-lg border-2 border-[#e0d3f2] bg-white px-4 py-3 text-left font-black text-[#3a2f52] transition hover:border-[#6d3f9c] disabled:opacity-60">
                      <span className="flex items-center gap-2">{l.colour ? <span className="inline-block h-4 w-4 rounded-full border border-white shadow" style={{ background: l.colour }} /> : null}<span className="capitalize">{l.name}</span></span>
                      <OptionReadAloudButton text={l.name} />
                    </button>
                  ))}
                </div>
              )}
            </div>
          ) : phase === "interpret" ? (
            <div className="space-y-3">
              <div className="text-xs font-black uppercase tracking-[0.16em] text-[#8d4a96]">Evidence 2 of 2</div>
              <div className="flex items-start gap-2">
                <p className="text-lg font-black text-[#3a2f52]">What is the strongest conclusion supported by these two experiments?</p>
                <ReadAloudBtn text="What is the strongest conclusion supported by these two experiments?" />
              </div>
              <div className="grid gap-2">
                {shownInterpretationOptions.map((option) => (
                  <button key={option.id} type="button" disabled={settled} onClick={() => answerInterpretation(option.id)} className="flex min-h-16 items-center justify-between gap-3 rounded-lg border-2 border-[#e0d3f2] bg-white px-4 py-3 text-left font-black text-[#3a2f52] transition hover:border-[#6d3f9c] disabled:opacity-60">
                    <span>{option.label}</span>
                    <OptionReadAloudButton text={option.label} />
                  </button>
                ))}
              </div>
            </div>
          ) : phase === "recording" ? (
            <p className={`text-base font-bold ${tapNote ? "text-[#b4232c]" : "text-[#5a416f]"}`} role="status">
              {tapNote ?? (pending ? `It landed on ${nameOf(pending)}. Tap ${nameOf(pending)}'s row to add a tally mark.` : `Press ${cap(actionWord)}, then tap the row for what it landed on.`)}
            </p>
          ) : (
            <p className="text-sm font-bold text-[#6b6280]" role="status">{phase === "ready" ? `Press Auto-${actionWord} to run the experiment.` : "Watching the results build…"}</p>
          )}
        </div>
      </div>
    </div>
  );
}
