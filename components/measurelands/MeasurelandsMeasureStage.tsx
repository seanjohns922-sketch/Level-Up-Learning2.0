"use client";

import { useEffect, useState, type ReactNode } from "react";
import { Rabbit, RotateCcw, Turtle } from "lucide-react";
import DragPiece from "@/components/drag/DragPiece";
import OptionReadAloudButton from "@/components/OptionReadAloudButton";
import { Level2TypedCount } from "@/components/measurelands/MeasureTypedNumber";
import ReadAloudBtn from "@/components/ReadAloudBtn";
import type { PracticeTask } from "@/data/activities/year1/practice-task";
import { MEASURE_ANSWER_HINT, balanceTilt, measurePlaceHint, type MeasureAxis } from "@/lib/measurelands-ground-scenes";
import { useLessonLevel } from "@/lib/level1-look";
import { addUnitsHint, type AddUnitsKind } from "@/lib/measurelands-level1-hands-on";
import { useQuizPicks } from "@/lib/quiz-picks";

type CompareTask = Extract<PracticeTask, { kind: "measurementCompare" }>;
type CompareObject = CompareTask["objects"][number];

/** Seconds of race (or tap running) for each unit of compareValue. */
const SECONDS_PER_UNIT = 0.26;
const SETTLE_MS = 450;

/** How long the scene takes to show its result once everything is on. */
function settleMs(axis: MeasureAxis, objects: CompareObject[]): number {
  if (axis === "duration" || axis === "capacity") return Math.max(...objects.map((o) => o.compareValue)) * SECONDS_PER_UNIT * 1000 + SETTLE_MS;
  return 700 + SETTLE_MS;
}

function Thumb({ item, size }: { item: CompareObject; size: number }) {
  return item.imageSrc
    // eslint-disable-next-line @next/next/no-img-element
    ? <img src={item.imageSrc} alt="" draggable={false} style={{ width: size, height: size, objectFit: "contain" }} />
    : <span aria-hidden="true" style={{ fontSize: size * 0.7, lineHeight: 1 }}>{item.icon}</span>;
}

/** How a pick looks: right (green) or wrong (orange) in a lesson; just chosen in a weekly quiz, which never shows which. */
type PickLook = "right" | "wrong" | "chosen";
const PICK_LOOK: Record<PickLook, string> = {
  right: "border-[#16a34a] bg-[#dcfce7]",
  wrong: "border-[#ea580c] bg-[#ffedd5]",
  chosen: "border-[#7c3aed] bg-[#ede9fe] shadow-[0_0_0_5px_rgba(124,58,237,0.35)]",
};
type Picked = { id: string; look: PickLook } | null;

/** The look for a pick: a weekly quiz shows it as chosen; a lesson shows right or wrong. */
const pickLook = (quiz: boolean, right: boolean): PickLook => (quiz ? "chosen" : right ? "right" : "wrong");

/** One answer spot on the stage: empty it takes a dropped piece; filled it is the answer button. */
function Spot({ index, item, ready, picked, onPick, className = "", children }: {
  index: number;
  item: CompareObject | null;
  ready: boolean;
  picked: Picked;
  onPick: (item: CompareObject) => void;
  className?: string;
  children?: React.ReactNode;
}) {
  if (!item) {
    return <div data-drop-target={`measure-spot-${index}`} data-measure-spot="empty"
      className={`flex items-center justify-center rounded-2xl border-[3px] border-dashed border-[#d6b86c] bg-white/60 text-3xl font-black text-[#a1824a] data-[drag-over]:border-[#7c3aed] data-[drag-over]:bg-[#ede9fe] ${className}`}>{children ?? "?"}</div>;
  }
  return <button type="button" disabled={!ready} aria-label={item.label} data-measure-spot={item.id} onClick={() => onPick(item)}
    className={`relative rounded-2xl border-[3px] transition ${picked?.id === item.id ? PICK_LOOK[picked.look] : ready ? "border-[#7c3aed] bg-white shadow-[0_0_0_4px_rgba(124,58,237,0.15)] hover:-translate-y-0.5" : "border-transparent bg-white/70"} ${className}`}>
    {children}
  </button>;
}

function MassScene({ slots, ready, picked, onPick, maxValue }: SceneProps) {
  if (slots.length === 2) {
    const [a, b] = slots;
    // Both on: the beam tips toward the heavier side. One on: that side drops all the way.
    const angle = balanceTilt(a?.compareValue ?? null, b?.compareValue ?? null);
    const drop = (side: -1 | 1) => Math.sin((angle * Math.PI) / 180) * 150 * side;
    return <div className="relative mx-auto h-[230px] w-full max-w-[560px]" data-measure-scene="mass" data-tilt={Math.sign(angle)}>
      <svg viewBox="0 0 560 230" aria-hidden="true" className="absolute inset-0 h-full w-full">
        <path d="M280 70v140M220 214h120" stroke="#3c2a63" strokeWidth="10" strokeLinecap="round" />
        <g style={{ transform: `rotate(${angle}deg)`, transformOrigin: "280px 70px", transition: "transform 700ms cubic-bezier(.3,1.4,.5,1)" }}>
          <path d="M130 70h300" stroke="#3c2a63" strokeWidth="9" strokeLinecap="round" />
        </g>
        <circle cx="280" cy="70" r="11" fill="#f5c542" stroke="#3c2a63" strokeWidth="4" />
      </svg>
      {[a, b].map((item, i) => (
        <div key={i} className="absolute top-[64px] flex w-[150px] flex-col items-center" style={{ left: i === 0 ? "23.2%" : "76.8%", transform: `translate(-50%, ${drop(i === 0 ? -1 : 1)}px)`, transition: "transform 700ms cubic-bezier(.3,1.4,.5,1)" }}>
          <span className="h-6 w-[3px] bg-[#3c2a63]" />
          <Spot index={i} item={item ?? null} ready={ready} picked={picked} onPick={onPick} className="flex h-[104px] w-[132px] items-end justify-center pb-1">
            {item ? <Thumb item={item} size={92} /> : null}
          </Spot>
          <span className="-mt-1 h-3 w-[146px] rounded-b-[18px] bg-[#a78bfa] ring-[3px] ring-[#3c2a63]" />
        </div>
      ))}
    </div>;
  }
  // Three: a hanging scale each; a heavier object stretches its spring further.
  return <div className="flex h-[250px] items-start justify-center gap-6" data-measure-scene="mass">
    {slots.map((item, i) => {
      // About 10px of spring for each unit, so even a one-unit difference shows.
      const stretch = item ? 10 + (item.compareValue / maxValue) * 120 : 10;
      return <div key={i} className="flex w-[140px] flex-col items-center">
        <span className="h-3 w-24 rounded-full bg-[#3c2a63]" />
        <span className="w-[10px] border-x-[3px] border-[#3c2a63] bg-[repeating-linear-gradient(180deg,#3c2a63_0_3px,transparent_3px_9px)]" data-stretch={Math.round(stretch)} style={{ height: stretch, transition: "height 700ms cubic-bezier(.3,1.4,.5,1)" }} />
        <Spot index={i} item={item} ready={ready} picked={picked} onPick={onPick} className="flex h-[96px] w-[124px] items-end justify-center pb-1">
          {item ? <Thumb item={item} size={84} /> : null}
        </Spot>
      </div>;
    })}
  </div>;
}

function LaneScene({ axis, slots, ready, picked, onPick, maxValue, run }: SceneProps & { axis: "length" | "duration"; run: number }) {
  const full = slots.every(Boolean);
  const order = full ? [...slots].sort((x, y) => x!.compareValue - y!.compareValue) : [];
  return <div className="flex flex-col gap-3" data-measure-scene={axis}>
    {slots.map((item, i) => {
      const share = item ? item.compareValue / maxValue : 0;
      const seconds = item ? item.compareValue * SECONDS_PER_UNIT : 0;
      const first = full && order[0] === item;
      const last = full && order[order.length - 1] === item;
      // The whole lane is the drop spot, then the answer button, so a child can tap the bar itself.
      return <Spot key={i} index={i} item={item} ready={ready} picked={picked} onPick={onPick} className="flex h-[78px] w-full items-center gap-3 px-2">
        <span className="flex w-[150px] shrink-0 items-center gap-2">
          {item ? <><Thumb item={item} size={58} /><span className="text-left text-sm font-black leading-tight text-[#3c2a63]">{item.label}</span></> : <span className="w-full text-center">?</span>}
        </span>
        <span className="relative block h-[46px] flex-1 overflow-hidden rounded-full bg-white/80 ring-2 ring-[#ead6a8]">
          <span className="absolute inset-y-0 left-0 w-[5px] bg-[#3c2a63]" aria-hidden="true" />
          {axis === "duration" ? <span className="absolute inset-y-0 right-0 w-[8px] bg-[repeating-linear-gradient(180deg,#3c2a63_0_6px,#fff_6px_12px)]" aria-hidden="true" /> : null}
          {item ? <span key={`${item.id}-${run}`} data-bar-share={axis === "length" ? share.toFixed(2) : undefined}
            className="absolute inset-y-[7px] left-[5px] rounded-full bg-gradient-to-r from-amber-300 to-amber-500"
            style={axis === "length"
              ? { width: `calc(${share * 100}% - 10px)`, animation: "measure-grow 700ms ease-out both" }
              : full ? { width: "calc(100% - 13px)", animation: `measure-grow ${seconds}s linear both` } : { width: 0 }} /> : null}
        </span>
        {axis === "duration" ? <span className="flex w-10 shrink-0 justify-center" aria-hidden="true">
          {ready && first ? <Rabbit className="h-9 w-9 text-[#16a34a]" /> : ready && last ? <Turtle className="h-9 w-9 text-[#b45309]" /> : null}
        </span> : null}
      </Spot>;
    })}
  </div>;
}

function StandScene({ slots, ready, picked, onPick, maxValue }: SceneProps) {
  return <div className="flex h-[236px] items-end justify-center gap-6 border-b-[6px] border-[#3c2a63] pb-0" data-measure-scene="height">
    {slots.map((item, i) => {
      const size = item ? Math.round(60 + (item.compareValue / maxValue) * 120) : 0;
      return <Spot key={i} index={i} item={item} ready={ready} picked={picked} onPick={onPick} className={`flex w-[190px] items-end justify-center rounded-b-none ${item ? "" : "h-[120px]"}`}>
        {item ? <span className="flex items-end" data-stand-size={size} style={{ height: size, animation: "measure-rise 600ms ease-out both" }}><Thumb item={item} size={size} /></span> : null}
      </Spot>;
    })}
  </div>;
}

function TapScene({ slots, ready, picked, onPick, maxValue, run }: SceneProps & { run: number }) {
  const full = slots.every(Boolean);
  return <div className="flex items-end justify-center gap-8" data-measure-scene="capacity">
    {slots.map((item, i) => {
      const share = item ? item.compareValue / maxValue : 0;
      return <div key={i} className="flex items-end gap-2">
        <Spot index={i} item={item} ready={ready} picked={picked} onPick={onPick} className="flex h-[150px] w-[132px] items-end justify-center pb-1">
          {item ? <Thumb item={item} size={Math.round(56 + share * 66)} /> : null}
        </Spot>
        {/* The tap runs at one speed into a measuring tube until the container would be full, so a bigger container runs longer. */}
        <div className="flex flex-col items-center" aria-hidden="true">
          <svg viewBox="0 0 40 30" className="h-7 w-10"><path d="M0 8h10q10 0 10 10v10" fill="none" stroke="#8f98a8" strokeWidth="8" /></svg>
          <div className="relative h-[150px] w-7 overflow-hidden rounded-b-xl rounded-t-md border-[3px] border-[#3c2a63] bg-white/80">
            {item && full ? <span key={`${item.id}-${run}`} data-water-share={share.toFixed(2)} className="absolute inset-x-0 bottom-0 bg-gradient-to-b from-sky-300 to-blue-600"
              style={{ height: `${share * 100}%`, animation: `measure-rise ${item.compareValue * SECONDS_PER_UNIT}s linear both` }} /> : null}
          </div>
        </div>
      </div>;
    })}
  </div>;
}

type SceneProps = {
  slots: Array<CompareObject | null>;
  ready: boolean;
  picked: Picked;
  onPick: (item: CompareObject) => void;
  maxValue: number;
};

const STAGE_KEYFRAMES = `
@keyframes measure-grow { from { transform: scaleX(0); } to { transform: scaleX(1); } }
@keyframes measure-rise { from { transform: scaleY(0); } to { transform: scaleY(1); } }
[data-measure-scene] [style*="measure-grow"] { transform-origin: left center; }
[data-measure-scene] [style*="measure-rise"] { transform-origin: bottom center; }
@media (prefers-reduced-motion: reduce) { [data-measure-scene] * { animation-duration: 1ms !important; transition-duration: 1ms !important; } }
`;

/**
 * The child puts every object into the scene (drag, or tap to send it to the next free spot).
 * Once all are in, the scene shows the true result, and only then can the child tap an answer.
 */
export function MeasureStage({ task, onCorrect, onWrong }: {
  task: CompareTask;
  onCorrect: () => void;
  onWrong: (answer: string) => void;
}) {
  const axis = task.objects[0]!.axis as MeasureAxis;
  const count = task.objects.length;
  const [slots, setSlots] = useState<Array<string | null>>(() => Array(count).fill(null));
  const [ready, setReady] = useState(false);
  const [picked, setPicked] = useState<Picked>(null);
  const [run, setRun] = useState(0);
  const quiz = useQuizPicks();
  const placed = slots.map((id) => task.objects.find((o) => o.id === id) ?? null);
  const full = placed.every(Boolean);
  const maxValue = Math.max(10, ...task.objects.map((o) => o.compareValue));

  useEffect(() => {
    if (!full) return;
    const timer = window.setTimeout(() => setReady(true), settleMs(axis, task.objects));
    return () => window.clearTimeout(timer);
  }, [full, run, axis, task.objects]);

  const place = (id: string, target: string | null) => {
    setSlots((current) => {
      if (current.includes(id)) return current;
      const asked = target?.startsWith("measure-spot-") ? Number(target.slice("measure-spot-".length)) : -1;
      const spot = current[asked] === null ? asked : current.indexOf(null);
      if (spot < 0) return current;
      const next = [...current];
      next[spot] = id;
      return next;
    });
  };

  const pick = (item: CompareObject) => {
    if (!ready || picked?.look === "right") return;
    const right = item.id === task.correctOptionId;
    setPicked({ id: item.id, look: pickLook(quiz, right) });
    if (!right) return onWrong(item.label);
    if (quiz) return onCorrect();
    window.setTimeout(onCorrect, 650);
  };

  const replay = () => { setReady(false); setRun((value) => value + 1); };
  const watching = full && !ready;
  // Once the answer is in (a quiz's first tap, or the right one) there is nothing left to do, so
  // "Now tap your answer." goes (LATER-088). A lesson's wrong tap keeps it: the child may tap again.
  const answered = picked !== null && (quiz || picked.look === "right");
  const hint = watching ? "Watch…" : answered ? null : full ? MEASURE_ANSWER_HINT : measurePlaceHint(axis, count);
  const sceneProps = { slots: placed, ready, picked, onPick: pick, maxValue };

  return <div data-measure-stage={axis} data-measure-ready={ready ? "true" : "false"}>
    <style>{STAGE_KEYFRAMES}</style>
    <div className="relative rounded-[26px] border-4 border-[#d6b86c] bg-[#fff5dc] p-4">
      {axis === "mass" ? <MassScene {...sceneProps} />
        : axis === "height" ? <StandScene {...sceneProps} />
          : axis === "capacity" ? <TapScene {...sceneProps} run={run} />
            : <LaneScene {...sceneProps} axis={axis} run={run} />}
      <div className="mt-3 flex flex-wrap items-center justify-center gap-3">
        {hint ? <span className="text-xl font-black text-[#3c2a63]">{hint}</span> : null}
        {watching || !hint ? null : <ReadAloudBtn text={hint} />}
        {ready && (axis === "duration" || axis === "capacity") && picked?.look !== "right" ? <button type="button" onClick={replay}
          className="inline-flex min-h-11 items-center gap-2 rounded-full border-2 border-[#d6b86c] bg-white px-4 text-base font-black text-[#5f4725]"><RotateCcw className="h-4 w-4" />See it again</button> : null}
      </div>
    </div>
    {full ? null : <div className={`mt-4 grid gap-4 ${count === 3 ? "grid-cols-3" : "grid-cols-2"}`}>
      {task.objects.map((item) => slots.includes(item.id)
        ? <div key={item.id} className="h-[132px] rounded-[24px] border-[3px] border-dashed border-[#ead6a8]" aria-hidden="true" />
        : <div key={item.id} className="relative">
          <DragPiece label={`Put ${item.label} in`} accepts={(target) => target.startsWith("measure-spot-")} onPlace={(target) => place(item.id, target)}
            className="flex h-[132px] w-full flex-col items-center justify-center gap-1 rounded-[24px] border-[3px] border-[#ead6a8] bg-white shadow-[0_10px_24px_rgba(180,120,20,0.12)]">
            <Thumb item={item} size={80} />
            <span className="text-base font-black uppercase tracking-[0.08em] text-[#5f4725]">{item.label}</span>
          </DragPiece>
          <OptionReadAloudButton text={item.label} className="absolute right-2 top-2 z-10" />
        </div>)}
    </div>}
  </div>;
}

/** Every add-units scene has one drop spot for the next unit: the pan, the jug or the end of the row. */
export const ADD_UNIT_TARGET = "add-unit";

/**
 * Level 1 "add units until it matches". The child drags units (or taps the box) onto the scene one
 * at a time; the scene shows the effect of each one. It locks the moment the units match, so the
 * child cannot overshoot, then the number choices appear (or, with none, the task is done).
 * Each card draws its own scene with its own unit art; this owns the count, the box and the marking.
 */
/** How long after the last unit goes in that a press on the number row is the same tap, not an answer. */
const LAST_UNIT_TAP_GUARD_MS = 500;

export function AddUnitsStage({ kind, target, objectLabel, unitName, unitArt, bulk, renderScene, options, correctAnswer, onCorrect, onWrong }: {
  kind: AddUnitsKind;
  target: number;
  objectLabel: string;
  unitName: string;
  unitArt: ReactNode;
  /** A second piece that adds this many units at once, offered while at least that many are still needed. */
  bulk?: number;
  renderScene: (count: number, done: boolean) => ReactNode;
  options?: number[];
  correctAnswer?: number;
  onCorrect: () => void;
  onWrong: (answer: string) => void;
}) {
  const [count, setCount] = useState(0);
  const [picked, setPicked] = useState<{ value: number; look: PickLook } | null>(null);
  // On an iPad the number row appears under the finger as the last unit goes in, and that same tap's
  // click would answer the middle number for the child, so the row only takes presses a moment later.
  const [answersLive, setAnswersLive] = useState(false);
  const quiz = useQuizPicks();
  const done = count >= target;
  const answers = options ?? [];
  // Level 2 types the count (Level2TypedCount); Level 1 taps a number.
  const typedCount = useLessonLevel() === 2 && answers.length > 0;
  const hint = addUnitsHint(kind, count, target, objectLabel, typedCount);
  // A Level 2 lesson's or weekly quiz's counted cubes or cups: the cube or cup box, then the typed count once
  // the units match, sit beside the scene, so the box, Check and Next stay on an iPad screen (a tall
  // container with 30 or more cups ran past it).
  const beside = typedCount && (kind === "cube" || kind === "cup");
  useEffect(() => {
    if (!done) return;
    const timer = setTimeout(() => setAnswersLive(true), LAST_UNIT_TAP_GUARD_MS);
    return () => clearTimeout(timer);
  }, [done]);

  const add = (units: number) => (spot: string | null) => {
    if (done || (spot !== null && spot !== ADD_UNIT_TARGET)) return;
    const next = Math.min(target, count + units);
    setCount(next);
    // With no number to choose, laying the last unit is the answer.
    if (next === target && !answers.length) window.setTimeout(onCorrect, 900);
  };
  const bulkOffered = Boolean(bulk && target - count >= bulk);
  const pick = (value: number) => {
    if (picked?.look === "right" || !answersLive) return;
    const right = value === correctAnswer;
    setPicked({ value, look: pickLook(quiz, right) });
    if (!right) return onWrong(String(value));
    if (quiz) return onCorrect();
    window.setTimeout(onCorrect, 650);
  };

  return <div data-add-units={kind} data-add-units-count={count} data-add-units-done={done ? "true" : "false"} className={beside ? "grid items-center gap-4 md:grid-cols-[minmax(0,1fr)_320px]" : "space-y-4"}>
    <div className="relative rounded-[26px] border-4 border-[#d6b86c] bg-[#fff5dc] p-4">
      {renderScene(count, done)}
      <div className="mt-3 flex flex-wrap items-center justify-center gap-3">
        <span className="text-xl font-black text-[#3c2a63]">{hint}</span>
        <ReadAloudBtn text={hint} />
      </div>
    </div>
    {done ? (answers.length ? <Level2TypedCount label={`How many ${unitName}s?`} unit={`${unitName}s`} answer={correctAnswer ?? target} onCorrect={onCorrect} onWrong={(response) => onWrong(response ?? "")}>
      <div className="grid grid-cols-3 gap-3">
      {answers.map((value) => <button key={value} type="button" data-add-units-answer={value} onClick={() => pick(value)}
        className={`relative flex min-h-[88px] items-center justify-center rounded-[24px] border-[3px] text-5xl font-black text-[#2c1c07] shadow-sm transition hover:-translate-y-0.5 active:scale-[0.98] ${picked?.value === value ? PICK_LOOK[picked.look] : "border-[#7c3aed] bg-[#fffaf0]"}`}>
        <span className="absolute right-3 top-3 z-10"><OptionReadAloudButton text={String(value)} /></span>
        {value}
      </button>)}
      </div>
    </Level2TypedCount> : null) : <div className={`flex items-center justify-center gap-4 rounded-[22px] border-[3px] border-[#ead6a8] bg-white px-4 py-3 ${beside ? "flex-col text-center" : ""}`}>
      <span className="text-base font-black uppercase tracking-[0.12em] text-[#5f4725]">{unitName} box</span>
      <DragPiece label={`Drag a ${unitName}`} accepts={(spot) => spot === ADD_UNIT_TARGET} onPlace={add(1)}
        className="flex h-[84px] w-[84px] items-center justify-center rounded-2xl border-[3px] border-dashed border-[#d6b86c] bg-[#fffaf0] shadow-[0_8px_18px_rgba(180,120,20,0.15)]">
        {unitArt}
      </DragPiece>
      {bulkOffered ? <DragPiece label={`Drag ${bulk} ${unitName}s`} accepts={(spot) => spot === ADD_UNIT_TARGET} onPlace={add(bulk!)}
        className="relative flex h-[84px] w-[84px] items-center justify-center rounded-2xl border-[3px] border-dashed border-[#7c3aed] bg-[#f5f3ff] shadow-[0_8px_18px_rgba(124,58,237,0.15)]">
        <span data-add-units-bulk={bulk}>{unitArt}</span>
        <span className="absolute -right-2 -top-2 grid h-8 min-w-8 place-items-center rounded-full bg-[#7c3aed] px-1.5 text-sm font-black text-white shadow">{bulk}</span>
      </DragPiece> : null}
      <span className="max-w-[220px] text-sm font-bold leading-tight text-[#5f4725]">{bulkOffered ? `Drag one on, or ${bulk} at once. Tapping works too.` : `Drag one on, or tap the ${unitName}.`}</span>
    </div>}
  </div>;
}
