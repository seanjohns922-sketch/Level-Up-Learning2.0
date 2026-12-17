"use client";

import { useState, type ReactNode } from "react";
import DragPiece from "@/components/drag/DragPiece";
import OptionReadAloudButton from "@/components/OptionReadAloudButton";
import ReadAloudBtn from "@/components/ReadAloudBtn";
import GroundObjectToken from "@/components/ground/GroundObjectToken";
import HopTrack from "@/components/ground/hands-on/HopTrack";
import PairUpBoard from "@/components/ground/hands-on/PairUpBoard";
import { TouchCountChip, TouchCountToken, useTouchCount } from "@/components/ground/hands-on/TouchCount";
import { groundQuizHandsOn, groundQuizPodium, patternOptionTokens } from "@/lib/ground-hands-on";
import type { PrepNumberNexusQuizQuestion, PrepNumberNexusQuizVisual } from "@/data/quizzes/prepNumberNexus";

type Visual<T extends PrepNumberNexusQuizVisual["type"]> = Extract<PrepNumberNexusQuizVisual, { type: T }>;
type Answer = { chosen?: number; onChoose: (index: number) => void };

const TOKEN = "crystal";
const COLUMNS: Record<number, string> = { 2: "grid-cols-2", 3: "grid-cols-3", 4: "grid-cols-4", 5: "grid-cols-5" };

function Surface({ children, hint }: { children: ReactNode; hint?: string }) {
  return (
    <div className="mb-4 space-y-3 rounded-lg border border-cyan-900/15 bg-[#f8fbfc] p-4 text-slate-950 shadow-[0_8px_24px_rgba(15,23,42,0.08)] sm:p-5">
      {children}
      {hint ? <p className="m-0 flex items-center justify-center gap-2 text-center text-base font-bold text-[#3f5f59]">{hint}<ReadAloudBtn text={hint} size="sm" /></p> : null}
    </div>
  );
}

/** A big picture answer button, read aloud on request, that keeps the quiz's own option hook. */
function ChoiceButton({ selected, disabled = false, speakText, onClick, children }: { selected: boolean; disabled?: boolean; speakText: string; onClick: () => void; children: ReactNode }) {
  return (
    <div className="relative">
      <button
        type="button"
        data-quiz-option
        disabled={disabled}
        aria-label={speakText}
        aria-pressed={selected}
        onClick={onClick}
        className={`flex min-h-[96px] w-full items-center justify-center gap-3 rounded-2xl border-2 border-b-[6px] bg-white px-4 py-3 text-2xl font-black text-[#134e4a] transition disabled:opacity-40 ${selected ? "border-teal-500 ring-4 ring-teal-500/20" : "border-[#99f6e4]"}`}
      >
        {children}
      </button>
      <span className="absolute right-2 top-2"><OptionReadAloudButton text={speakText} /></span>
    </div>
  );
}

// ── Touch to count ─────────────────────────────────────────────────────────────────────────────
function TouchCollection({ visual }: { visual: Visual<"ground_quiz_collection"> }) {
  const counter = useTouchCount();
  // Counting runs on across the groups (ten, then the extras), so each object has one place in the count.
  const firsts = visual.groups.map((_, group) => visual.groups.slice(0, group).reduce((sum, count) => sum + count, 0));
  return (
    <Surface hint="Touch each one to count it.">
      <div className="flex justify-end"><TouchCountChip counter={counter} /></div>
      <div className="flex flex-wrap items-start justify-center gap-5">
        {visual.groups.map((count, group) => {
          const layout = (visual.columns?.[group] && COLUMNS[visual.columns[group]!]) ?? (visual.structured ? "grid-cols-5" : "grid-cols-4 sm:grid-cols-5");
          return (
            <div key={group} className="flex min-w-32 flex-col items-center gap-3 rounded-lg border border-cyan-800/20 bg-white p-4">
              {visual.labels?.[group] ? <div className="text-sm font-black text-slate-700">{visual.labels[group]}</div> : null}
              <div className={`grid w-fit justify-center gap-x-2 gap-y-3 ${layout}`}>
                {Array.from({ length: count }, (_, index) => <TouchCountToken key={index} objectType={TOKEN} index={firsts[group]! + index} counter={counter} size="sm" />)}
              </div>
            </div>
          );
        })}
      </div>
    </Surface>
  );
}

// ── Pair them up ───────────────────────────────────────────────────────────────────────────────
function PairUp({ question, visual, chosen, onChoose }: { question: PrepNumberNexusQuizQuestion; visual: Visual<"ground_quiz_collection"> } & Answer) {
  // Coming back to an answered question finds it already paired, so the answer stays open.
  const [ready, setReady] = useState(chosen !== undefined);
  const options = question.options ?? [];
  return (
    <Surface>
      <PairUpBoard groupA={{ quantity: visual.groups[0]!, objectType: "energy_orbs" }} groupB={{ quantity: visual.groups[1]!, objectType: "gems" }} startPaired={chosen !== undefined} onReady={setReady} />
      <div className={`grid gap-3 ${options.length === 3 ? "sm:grid-cols-3" : "grid-cols-2"}`}>
        {options.map((option, index) => (
          <ChoiceButton key={option} selected={chosen === index} disabled={!ready} speakText={option === "equal" ? "Same" : option} onClick={() => onChoose(index)}>
            {option === "equal" ? <><span className="text-4xl">=</span> Same</> : option}
          </ChoiceButton>
        ))}
      </div>
      {!ready ? <p className="m-0 text-center text-base font-bold text-[#3f5f59]">Pair them all up first, then choose.</p> : null}
    </Surface>
  );
}

// ── Podium ─────────────────────────────────────────────────────────────────────────────────────
function Podium({ question, built, onBuilt }: { question: PrepNumberNexusQuizQuestion; built?: string; onBuilt: (order: string | null) => void }) {
  const podium = groundQuizPodium(question)!;
  // The numbers wait in the tray out of order, so the asked-for order is never already there.
  const tray = [podium.values[1]!, podium.values[2]!, podium.values[0]!];
  const [steps, setSteps] = useState<Array<number | null>>(() => built ? built.split(", ").map(Number) : tray.map(() => null));
  const labels = podium.descending ? ["Greatest", "", "Least"] : ["Least", "", "Most"];
  function place(value: number, step: number | null) {
    const index = step ?? steps.indexOf(null);
    if (index < 0 || steps[index] !== null) return;
    const next = steps.map((current, i) => (i === index ? value : current));
    setSteps(next);
    if (next.every((v) => v !== null)) onBuilt(next.join(", "));
  }
  function lift(step: number) {
    setSteps(steps.map((current, i) => (i === step ? null : current)));
    onBuilt(null);
  }
  return (
    <Surface hint="Drag each number onto a step, or tap it to fill the next step.">
      <div className="flex items-end justify-center gap-3">
        {steps.map((value, step) => (
          <div key={step} className="flex w-28 flex-col items-center gap-1">
            <div className="h-7 text-lg font-black text-teal-900">{labels[step]}</div>
            <div
              data-drop-target={value === null ? `step-${step}` : undefined}
              className={`grid w-full place-items-center rounded-t-xl border-2 border-amber-500 bg-gradient-to-b from-amber-200 to-amber-400 data-[drag-over]:ring-4 data-[drag-over]:ring-teal-300`}
              style={{ height: 64 + (podium.descending ? 2 - step : step) * 22 }}
            >
              {value === null ? <span className="text-base font-extrabold text-amber-900/70">{step + 1}{["st", "nd", "rd"][step]}</span> : (
                <button type="button" aria-label={`Take ${value} off`} onClick={() => lift(step)} className="grid h-14 w-16 place-items-center rounded-xl bg-white text-3xl font-black text-teal-900 shadow">{value}</button>
              )}
            </div>
          </div>
        ))}
      </div>
      <div className="flex justify-center gap-3">
        {tray.filter((value) => !steps.includes(value)).map((value) => (
          <DragPiece key={value} label={`Number ${value}`} accepts={(target) => target.startsWith("step-")} onPlace={(target) => place(value, target ? Number(target.slice(5)) : null)} className="grid h-20 w-20 place-items-center rounded-2xl border-2 border-b-[6px] border-teal-400 bg-white text-4xl font-black text-teal-900">
            {value}
          </DragPiece>
        ))}
      </div>
    </Surface>
  );
}

// ── Hop along the track ────────────────────────────────────────────────────────────────────────
function HopVisual({ visual }: { visual: Visual<"ground_quiz_sequence"> }) {
  // "Start at 9. Move back one step." draws [?, 9]: Numbot starts on the number given.
  const startIndex = visual.values[0] === null ? visual.values.length - 1 : 0;
  const [position, setPosition] = useState(startIndex);
  return (
    <Surface hint="Drag Numbot one stone at a time, or tap the next stone.">
      <HopTrack stones={visual.values} startIndex={startIndex} position={position} forward={startIndex === 0 ? 1 : -1} onHop={setPosition} />
    </Surface>
  );
}

// ── Act it out ─────────────────────────────────────────────────────────────────────────────────
function Tray({ id, children, className = "" }: { id?: string; children: ReactNode; className?: string }) {
  return <div data-drop-target={id} className={`flex min-h-20 min-w-32 flex-wrap content-center items-center justify-center gap-2 rounded-xl border-2 border-dashed p-3 data-[drag-over]:ring-4 data-[drag-over]:ring-amber-300 ${className}`}>{children}</div>;
}

function Piece({ label, target, onPlace }: { label: string; target: (id: string) => boolean; onPlace: (target: string | null) => void }) {
  return <DragPiece label={label} accepts={target} onPlace={onPlace} className="rounded-lg"><GroundObjectToken objectType={TOKEN} size="sm" /></DragPiece>;
}

function ChangeActOut({ visual }: { visual: Visual<"ground_quiz_change"> }) {
  const [moved, setMoved] = useState(0);
  const adding = visual.action === "add";
  const move = () => setMoved((current) => Math.min(visual.change, current + 1));
  const tokens = (count: number) => Array.from({ length: count }, (_, index) => <GroundObjectToken key={index} objectType={TOKEN} size="sm" />);
  if (adding) {
    return (
      <Surface hint={moved < visual.change ? "Drag the new ones into the group." : "Now count them all."}>
        <div className="flex flex-wrap items-center justify-center gap-5">
          <Tray id="group" className="border-cyan-800/25 bg-white">{tokens(visual.start + moved)}</Tray>
          <Tray className="border-emerald-700/30 bg-emerald-50">
            {Array.from({ length: visual.change - moved }, (_, index) => <Piece key={index} label="Move this one into the group" target={(id) => id === "group"} onPlace={move} />)}
          </Tray>
        </div>
      </Surface>
    );
  }
  return (
    <Surface hint={moved < visual.change ? "Drag some away to fill the empty spaces." : "Now count the ones left."}>
      <div className="flex flex-wrap items-center justify-center gap-5">
        <Tray className="border-cyan-800/25 bg-white">
          {Array.from({ length: visual.start - moved }, (_, index) => moved < visual.change
            ? <Piece key={index} label="Move this one away" target={(id) => id === "away"} onPlace={move} />
            : <GroundObjectToken key={index} objectType={TOKEN} size="sm" />)}
        </Tray>
        <Tray id="away" className="border-rose-700/30 bg-rose-50">
          {Array.from({ length: visual.change }, (_, index) => index < moved
            ? <GroundObjectToken key={index} objectType={TOKEN} size="sm" muted />
            : <span key={index} className="h-9 w-9 rounded-lg border-2 border-dashed border-rose-300 bg-white" />)}
        </Tray>
      </div>
    </Surface>
  );
}

function ShareActOut({ visual }: { visual: Visual<"ground_quiz_share"> }) {
  // Sharing deals into the teams shown. Grouping opens a new tray each time one fills, so the
  // number of groups is found by doing it, never drawn in advance.
  const [trays, setTrays] = useState<number[]>(() => Array.from({ length: visual.groupSize ? 1 : visual.groups ?? 1 }, () => 0));
  const placed = trays.reduce((sum, count) => sum + count, 0);
  const left = visual.total - placed;
  function put(target: string | null) {
    if (!left) return;
    const fewest = trays.indexOf(Math.min(...trays));
    const open = visual.groupSize ? trays.length - 1 : fewest;
    const index = target && !visual.groupSize ? Number(target.slice(5)) : open;
    if (visual.groupSize && trays[index]! >= visual.groupSize) return;
    const next = trays.map((count, i) => (i === index ? count + 1 : count));
    if (visual.groupSize && next[index] === visual.groupSize && left > 1) next.push(0);
    setTrays(next);
  }
  return (
    <Surface hint={left ? (visual.groupSize ? "Drag them into trays. A full tray makes a new one." : "Share them out, one at a time.") : "Now count."}>
      <div className="flex min-h-12 flex-wrap justify-center gap-2">
        {Array.from({ length: left }, (_, index) => <Piece key={index} label="Put this one in a tray" target={(id) => id.startsWith("tray-")} onPlace={put} />)}
      </div>
      <div className="flex flex-wrap justify-center gap-3">
        {trays.map((count, index) => (
          <Tray key={index} id={`tray-${index}`} className="border-cyan-800/25 bg-white">
            {Array.from({ length: count }, (_, k) => <GroundObjectToken key={k} objectType={TOKEN} size="sm" />)}
          </Tray>
        ))}
      </div>
    </Surface>
  );
}

// ── Picture patterns ───────────────────────────────────────────────────────────────────────────
function Strip({ tokens }: { tokens: string[] }) {
  return <span className="flex flex-wrap items-center justify-center gap-2">{tokens.map((token, index) => token === "?" ? <span key={index} className="grid h-12 w-12 place-items-center rounded-lg border-2 border-dashed border-slate-400 bg-white text-2xl font-black">?</span> : <GroundObjectToken key={index} objectType={token} size="md" />)}</span>;
}

function PatternChoice({ question, visual, chosen, onChoose }: { question: PrepNumberNexusQuizQuestion; visual: Visual<"ground_quiz_pattern"> } & Answer) {
  return (
    <Surface>
      <div className="flex justify-center rounded-lg border border-cyan-800/20 bg-white p-4"><Strip tokens={visual.sequence} /></div>
      <div className="grid gap-3 sm:grid-cols-3">
        {(question.options ?? []).map((option, index) => {
          const tokens = patternOptionTokens(option, visual.choices);
          return <ChoiceButton key={option} selected={chosen === index} speakText={tokens.join(", ")} onClick={() => onChoose(index)}><Strip tokens={tokens} /></ChoiceButton>;
        })}
      </div>
    </Surface>
  );
}

/**
 * The hands-on form of a Ground Number weekly quiz question. The question, its options and its
 * correct answer are unchanged: only the way the child works and answers is different.
 */
export default function GroundNumberQuizHandsOn({ question, chosen, built, onChoose, onBuilt }: {
  question: PrepNumberNexusQuizQuestion;
  /** The answer already given, as text, so a revisited podium shows it. */
  built?: string;
  onBuilt: (answer: string | null) => void;
} & Answer) {
  const kind = groundQuizHandsOn(question);
  const visual = question.visual;
  if (kind === "podium") return <Podium question={question} built={built} onBuilt={onBuilt} />;
  if (kind === "touch" && visual?.type === "ground_quiz_collection") return <TouchCollection visual={visual} />;
  if (kind === "pair" && visual?.type === "ground_quiz_collection") return <PairUp question={question} visual={visual} chosen={chosen} onChoose={onChoose} />;
  if (kind === "hop" && visual?.type === "ground_quiz_sequence") return <HopVisual visual={visual} />;
  if (kind === "act" && visual?.type === "ground_quiz_change") return <ChangeActOut visual={visual} />;
  if (kind === "act" && visual?.type === "ground_quiz_share") return <ShareActOut visual={visual} />;
  if (kind === "pattern" && visual?.type === "ground_quiz_pattern") return <PatternChoice question={question} visual={visual} chosen={chosen} onChoose={onChoose} />;
  return null;
}
