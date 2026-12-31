"use client";

import { useState } from "react";
import ReadAloudBtn from "@/components/ReadAloudBtn";
import OptionReadAloudButton from "@/components/OptionReadAloudButton";
import { useDialDrag } from "@/components/measurelands/useDialDrag";
import type { PracticeTask } from "@/data/activities/year1/practice-task";
import { useLessonLevel } from "@/lib/level1-look";
import {
  addSweep, angleStep, DIRECTION_ANGLES, partAngles, partsPassedSized, snapToQuarter, TURN_QUARTERS, turnEndAngle, turnProgress, turnReachesFinish,
} from "@/lib/measurelands-level2-hands-on";
import { useQuizPicks } from "@/lib/quiz-picks";

type Task = Extract<PracticeTask, { kind: "fractionTurn" }>;
const DIRECTIONS = { right: 0, down: 90, left: 180, up: 270 } as const;
const TURNS = { quarter: 90, half: 180, "three-quarter": 270, full: 360 } as const;

function FractionVisual({ parts, shaded }: { parts: 2 | 4 | 8; shaded: number }) {
  const c = 90;
  const r = 72;
  return (
    <svg viewBox="0 0 180 180" className="h-48 w-48" aria-label={`${shaded} of ${parts} equal parts shaded`}>
      {Array.from({ length: parts }, (_, index) => {
        const a = (index * 360) / parts - 90;
        const b = ((index + 1) * 360) / parts - 90;
        const p1 = [c + r * Math.cos((a * Math.PI) / 180), c + r * Math.sin((a * Math.PI) / 180)];
        const p2 = [c + r * Math.cos((b * Math.PI) / 180), c + r * Math.sin((b * Math.PI) / 180)];
        return <path key={index} d={`M ${c} ${c} L ${p1[0]} ${p1[1]} A ${r} ${r} 0 0 1 ${p2[0]} ${p2[1]} Z`} fill={index < shaded ? "#f59e0b" : "#f5f3ff"} stroke="#5b21b6" strokeWidth="3" />;
      })}
    </svg>
  );
}

function TurnVisual({ task }: { task: Task }) {
  const start = DIRECTIONS[task.startDirection ?? "up"];
  const turn = TURNS[task.turnFraction ?? "quarter"];
  const end = start + turn * (task.clockwise === false ? -1 : 1);
  const circumference = 2 * Math.PI * 70;
  return (
    <div className="relative h-48 w-48 rounded-full border-4 border-violet-200 bg-white" aria-label={`${task.turnFraction} turn`}>
      <svg viewBox="0 0 192 192" className="absolute inset-0 h-full w-full" aria-hidden="true">
        <circle cx="96" cy="96" r="70" fill="none" stroke="#ddd6fe" strokeWidth="8" />
        <circle
          cx="96"
          cy="96"
          r="70"
          fill="none"
          stroke="#8b5cf6"
          strokeLinecap="round"
          strokeWidth="8"
          strokeDasharray={`${(turn / 360) * circumference} ${circumference}`}
          transform={`rotate(${start} 96 96)${task.clockwise === false ? " translate(0 192) scale(1 -1)" : ""}`}
        />
      </svg>
      <div className="absolute left-1/2 top-1/2 h-1.5 w-16 origin-left rounded-full bg-amber-500" style={{ transform: `rotate(${start}deg)` }} />
      <div className="absolute left-1/2 top-1/2 h-1.5 w-16 origin-left rounded-full bg-violet-700" style={{ transform: `rotate(${end}deg)` }} />
      <div className="absolute left-1/2 top-1/2 h-4 w-4 -translate-x-1/2 -translate-y-1/2 rounded-full bg-slate-900" />
      <div className="absolute bottom-2 left-0 right-0 text-center text-xs font-bold text-slate-600">gold start · purple finish</div>
    </div>
  );
}

/* ── Level 2: turn the dial ──
 * Fractional turns: the child turns the purple hand from the gold start to the purple finish; the
 * part it sweeps fills and the quarters count up (a lesson names the turn as well). Equal parts: the
 * hand goes once round the whole and each part lights as it passes, so the parts are counted. Either
 * way the answer choices wake once the dial is done, and are marked as before. Arrow keys turn the
 * hand a quarter (or a part) at a time; a tap on the face swings the hand there the short way. */
const DIAL_PX = 270;
const DIAL_C = DIAL_PX / 2;
const DIAL_R = DIAL_PX * 0.4;

function dialPoint(angle: number, radius: number) {
  const radians = ((angle - 90) * Math.PI) / 180;
  return { x: DIAL_C + Math.cos(radians) * radius, y: DIAL_C + Math.sin(radians) * radius };
}

/** The slice of the dial between two angles, drawn the short or long way as the sweep says. */
function slice(from: number, sweep: number, radius: number) {
  if (Math.abs(sweep) >= 359.5) return `M ${DIAL_C - radius} ${DIAL_C} a ${radius} ${radius} 0 1 0 ${radius * 2} 0 a ${radius} ${radius} 0 1 0 ${-radius * 2} 0`;
  const a = dialPoint(from, radius);
  const b = dialPoint(from + sweep, radius);
  return `M ${DIAL_C} ${DIAL_C} L ${a.x} ${a.y} A ${radius} ${radius} 0 ${Math.abs(sweep) > 180 ? 1 : 0} ${sweep > 0 ? 1 : 0} ${b.x} ${b.y} Z`;
}

/** An open arc along the rim, the short or long way as the sweep says; a full turn is a whole ring. */
function arc(from: number, sweep: number, radius: number) {
  if (Math.abs(sweep) >= 359.5) return `M ${DIAL_C} ${DIAL_C - radius} a ${radius} ${radius} 0 1 1 0 ${radius * 2} a ${radius} ${radius} 0 1 1 0 ${-radius * 2}`;
  const a = dialPoint(from, radius);
  const b = dialPoint(from + sweep, radius);
  return `M ${a.x} ${a.y} A ${radius} ${radius} 0 ${Math.abs(sweep) > 180 ? 1 : 0} ${sweep > 0 ? 1 : 0} ${b.x} ${b.y}`;
}

/** Pizza colours (L2-ML-01): cheese slices, a crust rim, and pepperoni on the shaded slices. */
const PIZZA = { crust: "#c2843a", rim: "#f6d38b", cheese: "#fef3c7", passed: "#fde68a", topped: "#fdba74", line: "#9a5b1f" };

/** Three pepperoni rounds near the middle of a slice. */
function Pepperoni({ from, sweep, radius }: { from: number; sweep: number; radius: number }) {
  const mid = from + sweep / 2;
  const spots = sweep < 60 ? [0.6] : [0.42, 0.72];
  return <>{spots.flatMap((at, i) => {
    const spread = spots.length > 1 && i === 1 ? [-sweep / 5, sweep / 5] : [0];
    return spread.map((offset) => { const p = dialPoint(mid + offset, radius * at); return <circle key={`${at}-${offset}`} cx={p.x} cy={p.y} r={Math.max(7, radius * 0.11)} fill="#dc2626" stroke="#991b1b" strokeWidth={1.5} />; });
  })}</>;
}

function Arm({ angle, colour, dashed, width = 9 }: { angle: number; colour: string; dashed?: boolean; width?: number }) {
  const tip = dialPoint(angle, DIAL_R * 0.86);
  return <line x1={DIAL_C} y1={DIAL_C} x2={tip.x} y2={tip.y} stroke={colour} strokeWidth={width} strokeLinecap="round" strokeDasharray={dashed ? "10 9" : undefined} />;
}

/** The Level 2 dial; exported for the marking tests. */
export function FractionDialScene({ task, onCorrect, onWrong }: { task: Task; onCorrect: () => void; onWrong: (answer?: string) => void }) {
  const quiz = useQuizPicks();
  const isTurn = task.scene === "turn";
  const parts = task.parts ?? 4;
  const clockwise = task.clockwise !== false;
  const start = isTurn ? DIRECTION_ANGLES[task.startDirection ?? "up"] : 0;
  const finish = isTurn ? turnEndAngle(task.startDirection ?? "up", task.turnFraction ?? "quarter", clockwise) : 0;
  // The answers wake the first time the dial is done and stay awake after, so the latch moves with
  // the sweep in one update.
  const [{ sweep, woke }, setDial] = useState({ sweep: 0, woke: false });
  // Equal parts are counted going round one way, so that hand never runs back past 12.
  const clamp = (value: number) => (isTurn ? value : Math.max(0, value));
  const reaches = (value: number) => (isTurn ? turnReachesFinish(start, value, finish) : value >= 359.5);
  const done = reaches(sweep);
  const setSweep = (next: (current: number) => number) =>
    setDial((dial) => {
      const turned = next(dial.sweep);
      const awake = dial.woke || reaches(turned);
      return turned === dial.sweep && awake === dial.woke ? dial : { sweep: turned, woke: awake };
    });

  const dial = useDialDrag({
    onGrab: () => true,
    onTurn: ({ angle }) => setSweep((s) => clamp(addSweep(s, angleStep(start + s, angle)))),
    onRelease: () => setSweep((s) => (isTurn ? snapToQuarter(s) : s)),
  });
  const stepSize = isTurn ? 90 : 360 / parts;
  // Equal parts share the turn; an unequal whole (sizes) is cut in proportion (L2-ML-01).
  const angles = partAngles(parts, task.sizes);
  const pizza = task.picture === "pizza";
  const onKey = (event: React.KeyboardEvent) => {
    const by = event.key === "ArrowRight" || event.key === "ArrowUp" ? 1 : event.key === "ArrowLeft" || event.key === "ArrowDown" ? -1 : 0;
    if (!by) return;
    event.preventDefault();
    setSweep((s) => clamp(addSweep(Math.round(s / stepSize) * stepSize, by * stepSize)));
  };
  const passed = partsPassedSized(sweep, parts, task.sizes);
  // A lesson reads the dial out as the hand moves. A weekly quiz never does: quarters or a count of
  // parts would name the answer before the child chooses it. Once the dial is done neither names it,
  // so the child chooses the turn or fraction; the right-answer feedback names it.
  const status = done
    ? `Now choose the ${isTurn ? "turn" : "fraction"}.`
    : quiz
      ? isTurn ? "Drag the purple hand round from the gold start." : "Drag the hand once round the whole."
      : isTurn
        ? turnProgress(sweep, clockwise)
        : sweep === 0 ? "Drag the hand once round the whole." : `${passed} ${passed === 1 ? "part" : "parts"} passed. Keep going round.`;
  const hand = dialPoint(start + sweep, DIAL_R * 0.86);

  return (
    <div className="grid items-center gap-5 rounded-[28px] border border-violet-200 bg-white p-5 md:grid-cols-[270px_1fr]">
      <div className="relative mx-auto touch-none select-none" style={{ width: DIAL_PX, height: DIAL_PX }} data-turn-dial={isTurn ? "turn" : "parts"} data-turn-sweep={Math.round(sweep)} {...dial}>
        <svg viewBox={`0 0 ${DIAL_PX} ${DIAL_PX}`} className="h-full w-full" aria-hidden="true">
          <circle cx={DIAL_C} cy={DIAL_C} r={DIAL_PX * 0.47} fill={pizza ? PIZZA.crust : "#d4a24c"} />
          <circle cx={DIAL_C} cy={DIAL_C} r={DIAL_PX * 0.43} fill={pizza ? PIZZA.rim : "#fffdf7"} />
          {isTurn ? null : angles.map(({ from, sweep: width }, index) => {
            const shaded = index < (task.shadedParts ?? 1);
            const fill = pizza ? (shaded ? PIZZA.topped : index < passed ? PIZZA.passed : PIZZA.cheese) : shaded ? "#f59e0b" : index < passed ? "#ddd6fe" : "#f5f3ff";
            return (
              <g key={index}>
                <path data-part={index} d={slice(from, width, DIAL_R)} fill={fill} stroke={pizza ? PIZZA.line : "#5b21b6"} strokeWidth={3} />
                {pizza && shaded ? <Pepperoni from={from} sweep={width} radius={DIAL_R} /> : null}
              </g>
            );
          })}
          {isTurn && sweep ? <path d={slice(start, sweep, DIAL_R)} fill="rgba(124,58,237,0.18)" /> : null}
          {/* The turn shown in the question: a dotted path from the start, round to the finish. */}
          {isTurn ? <path data-turn-path d={arc(start, TURN_QUARTERS[task.turnFraction ?? "quarter"] * 90 * (clockwise ? 1 : -1), DIAL_R * 0.96)} fill="none" stroke="#a78bfa" strokeWidth={4} strokeDasharray="3 9" strokeLinecap="round" /> : null}
          {[0, 90, 180, 270].map((angle) => {
            const a = dialPoint(angle, DIAL_PX * 0.43);
            const b = dialPoint(angle, DIAL_PX * 0.36);
            return <line key={angle} x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke="#5b3d1c" strokeWidth={5} strokeLinecap="round" />;
          })}
          {isTurn ? <>
            <Arm angle={start} colour="#d97706" width={15} />
            <Arm angle={finish} colour="#7c3aed" dashed width={7} />
          </> : null}
          <Arm angle={start + sweep} colour="#6d28d9" width={7} />
          <circle cx={hand.x} cy={hand.y} r={15} fill="#6d28d9" stroke="#fff" strokeWidth={3} />
          <circle cx={DIAL_C} cy={DIAL_C} r={11} fill="#2a1c0c" />
        </svg>
        <button type="button" role="slider" aria-label={isTurn ? "Turn the purple hand" : "Turn the hand round the parts"} onKeyDown={onKey}
          aria-valuenow={Math.round(sweep)} aria-valuemin={isTurn ? -360 : 0} aria-valuemax={360} aria-valuetext={status}
          className="absolute h-12 w-12 -translate-x-1/2 -translate-y-1/2 rounded-full focus:outline-none focus-visible:ring-4 focus-visible:ring-[#a78bfa]" style={{ left: hand.x, top: hand.y }} />
      </div>
      <div className="flex min-w-0 flex-col gap-3">
      {isTurn ? <div className="flex gap-4 text-sm font-black text-slate-600"><span className="text-amber-700">gold start</span><span className="text-violet-700">purple finish</span><span>{clockwise ? "clockwise ↻" : "anticlockwise ↺"}</span></div> : null}
      <div className="flex items-center gap-2 text-center">
        <span data-turn-status className="text-xl font-black text-slate-900">{status}</span>
        <OptionReadAloudButton text={status} />
      </div>
      <div className="grid w-full grid-cols-2 gap-3" data-turn-choices={woke ? "awake" : "asleep"}>
        {task.options.map((option) => (
          <button key={option} type="button" disabled={!woke} onClick={() => (option === task.correctOption ? onCorrect() : onWrong(option))}
            className="relative min-h-20 rounded-2xl border-2 border-violet-200 bg-white px-4 text-lg font-black text-slate-900 disabled:opacity-45">
            <span className="absolute right-2 top-2"><OptionReadAloudButton text={option} /></span>{option}
          </button>
        ))}
      </div>
      {woke ? null : <p className="m-0 text-center text-sm font-bold text-slate-600">{isTurn ? "The answers wake up when the hand reaches the purple finish." : "The answers wake up when the hand has gone all the way round."}</p>}
      </div>
    </div>
  );
}

/**
 * Shade a fraction (Level 2 W5 L3, L2-ML-01): tap pizza slices to put pepperoni on them, then Check.
 * A lesson counts the slices topped so far; a weekly quiz does not, so the child counts them.
 */
export function FractionShadeScene({ task, onCorrect, onWrong }: { task: Task; onCorrect: () => void; onWrong: (answer?: string) => void }) {
  const quiz = useQuizPicks();
  const parts = task.parts ?? 4;
  const [topped, setTopped] = useState<number[]>([]);
  const [checked, setChecked] = useState(false);
  const angles = partAngles(parts);
  const toggle = (index: number) => { if (!checked) setTopped((now) => (now.includes(index) ? now.filter((i) => i !== index) : [...now, index])); };
  const check = () => {
    if (checked || !topped.length) return;
    setChecked(true);
    if (topped.length === task.shadeTarget) onCorrect();
    else onWrong(`${topped.length} of ${parts} slices`);
  };
  const status = quiz || !topped.length ? "Tap a slice to put pepperoni on it. Tap it again to take it off." : `${topped.length} of ${parts} slices have pepperoni.`;
  return (
    <div className="grid items-center gap-5 rounded-[28px] border border-violet-200 bg-white p-5 md:grid-cols-[270px_1fr]">
      <div className="relative mx-auto select-none" style={{ width: DIAL_PX, height: DIAL_PX }} data-shade-dial>
        <svg viewBox={`0 0 ${DIAL_PX} ${DIAL_PX}`} className="h-full w-full">
          <circle cx={DIAL_C} cy={DIAL_C} r={DIAL_PX * 0.47} fill={PIZZA.crust} />
          <circle cx={DIAL_C} cy={DIAL_C} r={DIAL_PX * 0.43} fill={PIZZA.rim} />
          {angles.map(({ from, sweep }, index) => {
            const on = topped.includes(index);
            return (
              <g key={index} role="button" tabIndex={0} aria-pressed={on} aria-label={`Slice ${index + 1}${on ? ", has pepperoni" : ""}`} data-shade-part={index}
                onClick={() => toggle(index)} onKeyDown={(event) => { if (event.key === "Enter" || event.key === " ") { event.preventDefault(); toggle(index); } }} className="cursor-pointer outline-none">
                <path d={slice(from, sweep, DIAL_R)} fill={on ? PIZZA.topped : PIZZA.cheese} stroke={PIZZA.line} strokeWidth={3} />
                {on ? <Pepperoni from={from} sweep={sweep} radius={DIAL_R} /> : null}
              </g>
            );
          })}
        </svg>
      </div>
      <div className="flex min-w-0 flex-col gap-3">
        <div className="flex items-center gap-2">
          <span data-shade-status className="text-xl font-black text-slate-900">{status}</span>
          <OptionReadAloudButton text={status} />
        </div>
        <div className="flex flex-wrap gap-3">
          <button type="button" onClick={() => setTopped([])} disabled={checked || !topped.length} className="min-h-14 rounded-2xl border-2 border-violet-200 bg-white px-5 text-lg font-black text-slate-900 disabled:opacity-45">Start again</button>
          <button type="button" onClick={check} disabled={checked || !topped.length} data-shade-check className="min-h-14 flex-1 rounded-2xl bg-violet-700 px-5 text-lg font-black text-white disabled:opacity-45">Check</button>
        </div>
      </div>
    </div>
  );
}

export function MeasurelandsFractionTurnCard({ task, onCorrect, onWrong }: { task: Task; onCorrect: () => void; onWrong: (answer?: string) => void }) {
  // Levels 2 and 3 turn the hand round the dial before naming the turn.
  const level = useLessonLevel();
  const dial = level === 2 || level === 3;
  if (task.scene === "shade") return (
    <div className="measurelands-shell space-y-4">
      <div className="rounded-[28px] border border-amber-200 bg-[#fffaf0] p-5 shadow-sm">
        <div className="mb-3 text-xs font-black uppercase text-violet-800">{task.badgeLabel ?? "Fraction Mission"}</div>
        <div className="flex items-start gap-3"><h2 className="flex-1 text-2xl font-black text-slate-900">{task.prompt}</h2><ReadAloudBtn text={task.speakText ?? task.prompt} size="md" /></div>
      </div>
      <FractionShadeScene task={task} onCorrect={onCorrect} onWrong={onWrong} />
    </div>
  );
  return (
    <div className="measurelands-shell space-y-4">
      <div className="rounded-[28px] border border-amber-200 bg-[#fffaf0] p-5 shadow-sm">
        <div className="mb-3 text-xs font-black uppercase text-violet-800">{task.badgeLabel ?? "Fraction Mission"}</div>
        <div className="flex items-start gap-3"><h2 className="flex-1 text-2xl font-black text-slate-900">{task.prompt}</h2><ReadAloudBtn text={task.speakText ?? task.prompt} size="md" /></div>
      </div>
      {dial ? <FractionDialScene task={task} onCorrect={onCorrect} onWrong={onWrong} /> : <>
      <div className="flex justify-center rounded-[28px] border border-violet-200 bg-white p-5">
        {task.scene === "fraction" ? <FractionVisual parts={task.parts ?? 4} shaded={task.shadedParts ?? 1} /> : <TurnVisual task={task} />}
      </div>
      <div className="grid grid-cols-2 gap-3">
        {task.options.map((option) => (
          <button key={option} type="button" onClick={() => option === task.correctOption ? onCorrect() : onWrong(option)} className="relative min-h-20 rounded-2xl border-2 border-violet-200 bg-white px-4 text-lg font-black text-slate-900">
            <span className="absolute right-2 top-2"><OptionReadAloudButton text={option} /></span>{option}
          </button>
        ))}
      </div>
      </>}
    </div>
  );
}
