"use client";

import { useRef, useState } from "react";
import { Check, Play, RotateCcw, Send, Sparkles, X } from "lucide-react";
import OptionReadAloudButton from "@/components/OptionReadAloudButton";
import { ShapeVisual, TaskHeading } from "@/components/starpath/StarpathShapeTaskCard";
import { PositionObjectVisual } from "@/components/starpath/StarpathPositionCards";
import {
  ARROW_ICON,
  DELTA,
  DIRECTION_WORD,
  DirectionGrid,
  GridMarker,
  type Cell,
  type Direction,
} from "@/components/starpath/StarpathDirectionCards";
import type { PracticeTask } from "@/data/activities/year1/practice-task";
import { useLessonLevel } from "@/lib/level1-look";

type TurnMoveTask = Extract<PracticeTask, { kind: "starpathTurnMove" }>;
type RouteDebugTask = Extract<PracticeTask, { kind: "starpathRouteDebug" }>;
type RouteBuildTask = Extract<PracticeTask, { kind: "starpathRouteBuild" }>;
type RouteRecordTask = Extract<PracticeTask, { kind: "starpathRouteRecord" }>;
type RouteCompareTask = Extract<PracticeTask, { kind: "starpathRouteCompare" }>;

/** A Week 8 shape landmark: a stone with its shape, so the map is read by shape (L1-17). */
const LANDMARK_COLOUR: Record<string, string> = { triangle: "#f59e0b", circle: "#22d3ee", square: "#a78bfa", rectangle: "#f472b6" };

const FACING_ANGLE: Record<Direction, number> = { up: -90, right: 0, down: 90, left: 180 };

const PATH_STYLE = (
  <style>{`
    @keyframes sp-path-shake { 0%,100%{transform:translateX(0)} 25%{transform:translateX(-5px)} 75%{transform:translateX(5px)} }
    .sp-path-shake { animation: sp-path-shake 0.4s ease-in-out; }
    @keyframes sp-path-pop { 0%{transform:scale(0.6);opacity:0} 60%{transform:scale(1.08);opacity:1} 100%{transform:scale(1);opacity:1} }
    .sp-path-pop { animation: sp-path-pop 0.4s ease-out; }
    @media (prefers-reduced-motion: reduce) { .sp-path-shake, .sp-path-pop { animation: none; } }
  `}</style>
);

// ── Level 1 · Week 5 — Direction Words (facing-aware turns and moves) ─────────
// A rover faces a direction. The student turns from that facing or reads which
// move was made. Single-answer so it grades cleanly in the weekly quiz.
export function StarpathTurnMoveCard({
  task,
  onCorrect,
  onWrong,
}: {
  task: TurnMoveTask;
  onCorrect: (response?: string) => void;
  onWrong: (response?: string) => void;
}) {
  const banner =
    task.mode === "turn" && task.turn
      ? `Facing ${DIRECTION_WORD[task.facing]} · turn ${task.turn}`
      : task.mode === "face"
        ? `Facing ${DIRECTION_WORD[task.facing]}`
        : "Which move was that?";
  return (
    <div>
      <TaskHeading prompt={task.prompt} speech={task.speakText} />
      <div className="mx-auto mb-5 flex w-full max-w-sm flex-col items-center rounded-2xl border-2 border-cyan-300 bg-gradient-to-b from-indigo-950 via-violet-900 to-slate-950 p-5 text-white shadow-inner">
        <span className="text-xs font-black uppercase tracking-[0.16em] text-cyan-200">{banner}</span>
        <div className="relative mt-3 flex h-28 w-28 items-center justify-center">
          <span
            aria-hidden="true"
            className="absolute h-24 w-24 rounded-full border-2 border-dashed border-cyan-300/40"
          />
          <span
            aria-hidden="true"
            className="absolute text-cyan-300 transition-transform"
            style={{ transform: `rotate(${FACING_ANGLE[task.facing]}deg) translateX(38px)` }}
          >
            <svg viewBox="0 0 24 24" className="h-7 w-7" fill="currentColor">
              <path d="M4 12h12l-4-4m4 4l-4 4" stroke="currentColor" strokeWidth="2.5" fill="none" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </span>
          <PositionObjectVisual objectId={task.object} className="h-16 w-16" />
        </div>
      </div>
      <div className="mx-auto grid max-w-lg grid-cols-2 gap-3 sm:grid-cols-4">
        {task.options.map((option) => {
          const Icon = option.direction ? ARROW_ICON[option.direction] : null;
          return (
            <button
              key={option.id}
              type="button"
              onClick={() => (option.id === task.correctOptionId ? onCorrect(String(option.id)) : onWrong(String(option.id)))}
              className="relative flex min-h-16 flex-col items-center justify-center gap-1 rounded-2xl border-2 border-violet-200 bg-white px-3 text-indigo-950 shadow-sm transition hover:-translate-y-0.5 hover:border-cyan-400 hover:shadow-lg active:scale-[0.98]"
            >
              {Icon ? <Icon className="h-6 w-6" strokeWidth={2.75} /> : null}
              <span className="text-sm font-black">{option.label}</span>
              <OptionReadAloudButton text={option.label} className="absolute right-1.5 top-1.5" />
            </button>
          );
        })}
      </div>
      {PATH_STYLE}
    </div>
  );
}

// ── Level 1 · Week 6 — Route debugger (find the broken step) ──────────────────
export function StarpathRouteDebugCard({
  task,
  onCorrect,
  onWrong,
}: {
  task: RouteDebugTask;
  onCorrect: (response?: string) => void;
  onWrong: (response?: string) => void;
}) {
  const [wrongTap, setWrongTap] = useState<string | null>(null);
  // Level 1 lessons and quizzes: the steps sit beside the map, so the last step and Next stay on an
  // iPad screen. Tests set no level, so they keep the steps under the map.
  const beside = useLessonLevel() === 1;

  function tap(stepId: string) {
    if (stepId === task.wrongStepId) {
      onCorrect(stepId);
    } else {
      setWrongTap(stepId);
      setTimeout(() => setWrongTap((value) => (value === stepId ? null : value)), 440);
      onWrong(stepId);
    }
  }

  return (
    <div>
      <TaskHeading prompt={task.prompt} speech={task.speakText} />
      <div className={beside ? "grid items-center gap-5 md:grid-cols-[minmax(0,1fr)_240px]" : undefined}>
        <DirectionGrid cols={task.cols} rows={task.rows}>
          <GridMarker cell={task.goal} cols={task.cols} rows={task.rows} z={5}>
            <div className="flex h-4/5 w-4/5 items-center justify-center rounded-xl border-2 border-dashed border-amber-300/70 bg-amber-300/10">
              <PositionObjectVisual objectId={task.goal.object} className="h-3/4 w-3/4" />
            </div>
          </GridMarker>
          <GridMarker cell={task.start} cols={task.cols} rows={task.rows} z={20}>
            <PositionObjectVisual objectId={task.object} className="h-4/5 w-4/5" />
          </GridMarker>
        </DirectionGrid>
        <div>
          <p className={`${beside ? "" : "mt-4 "}mb-2 text-center text-xs font-black uppercase tracking-[0.16em] text-violet-700`}>
            Tap the step that breaks the route
          </p>
          <div className={beside ? "grid gap-2" : "mx-auto flex max-w-xl flex-wrap items-center justify-center gap-2"}>
            {task.steps.map((step, index) => {
              const Icon = ARROW_ICON[step.direction];
              return (
                <button
                  key={step.id}
                  type="button"
                  aria-label={`Step ${index + 1}: ${DIRECTION_WORD[step.direction]}`}
                  onClick={() => tap(step.id)}
                  className={[
                    "flex min-h-14 items-center gap-1.5 rounded-2xl border-2 px-3 py-2 font-black text-indigo-950 transition active:scale-95",
                    wrongTap === step.id
                      ? "sp-path-shake border-rose-400 bg-rose-100"
                      : "border-violet-200 bg-white hover:-translate-y-0.5 hover:border-cyan-400 hover:shadow-md",
                  ].join(" ")}
                >
                  <span className="flex h-6 w-6 items-center justify-center rounded-full bg-violet-100 text-xs">{index + 1}</span>
                  <Icon className="h-5 w-5" strokeWidth={2.75} />
                  <span className="text-sm">{DIRECTION_WORD[step.direction]}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>
      {PATH_STYLE}
    </div>
  );
}

// ── Level 1 · Week 7 — Give the Route (compose an ordered sequence) ───────────
// The student appends moves to build a route. "Run" steps the traveller through
// the moves; success when it lands on the goal without leaving the grid.
export function StarpathRouteBuildCard({
  task,
  onComplete,
  onWrong,
}: {
  task: RouteBuildTask;
  onComplete: (response?: string) => void;
  onWrong: (studentAnswer?: string) => void;
}) {
  const [moves, setMoves] = useState<Direction[]>(task.preset ? [...task.preset] : []);
  const [cell, setCell] = useState<Cell>(task.start);
  const [status, setStatus] = useState<"editing" | "running" | "fail" | "done">("editing");
  const doneRef = useRef(false);
  const submittedRef = useRef(false);
  const [submitted, setSubmitted] = useState(false);
  const cellKey = (value: Cell) => `${value.r}:${value.c}`;
  const blockedKeys = new Set((task.blocked ?? []).map(cellKey));
  const checkpointKeys = new Set((task.checkpoints ?? []).map(cellKey));
  const attemptLocked = task.singleAttempt === true && submitted;

  function add(direction: Direction) {
    if (status === "running" || status === "done" || attemptLocked) return;
    if (moves.length >= task.maxSteps) return;
    setMoves((prev) => [...prev, direction]);
    setStatus("editing");
    setCell(task.start);
  }

  function undo() {
    if (status === "running" || status === "done" || attemptLocked) return;
    setMoves((prev) => prev.slice(0, -1));
    setStatus("editing");
    setCell(task.start);
  }

  function reset() {
    if (status === "done" || attemptLocked) return;
    setMoves(task.preset ? [...task.preset] : []);
    setStatus("editing");
    setCell(task.start);
  }

  function run() {
    if (status === "running" || status === "done" || attemptLocked || moves.length === 0) return;
    if (task.singleAttempt && submittedRef.current) return;
    if (task.singleAttempt) {
      submittedRef.current = true;
      setSubmitted(true);
    }
    setStatus("running");
    let index = 0;
    let position: Cell = task.start;
    let leftGrid = false;
    let hitBlocked = false;
    const visitedCheckpoints = new Set<string>();
    if (checkpointKeys.has(cellKey(position))) {
      visitedCheckpoints.add(cellKey(position));
    }
    setCell(task.start);
    const timer = window.setInterval(() => {
      const direction = moves[index];
      if (!direction) {
        window.clearInterval(timer);
        const reached = !leftGrid
          && !hitBlocked
          && visitedCheckpoints.size === checkpointKeys.size
          && position.r === task.goal.r
          && position.c === task.goal.c;
        if (reached && !doneRef.current) {
          doneRef.current = true;
          setStatus("done");
          setTimeout(() => onComplete(JSON.stringify(moves)), 1000);
        } else {
          setStatus("fail");
          if (task.singleAttempt) {
            onWrong(moves.join(", "));
          }
        }
        return;
      }
      const delta = DELTA[direction];
      const next = {
        r: position.r + delta.dr,
        c: position.c + delta.dc,
      };
      if (
        next.r < 0
        || next.r >= task.rows
        || next.c < 0
        || next.c >= task.cols
      ) {
        leftGrid = true;
      } else {
        position = next;
        if (blockedKeys.has(cellKey(position))) hitBlocked = true;
        if (checkpointKeys.has(cellKey(position))) {
          visitedCheckpoints.add(cellKey(position));
        }
      }
      setCell(position);
      index += 1;
    }, 340);
  }

  const paletteWord =
    task.mode === "record"
      ? "Record the route"
      : task.mode === "improve"
        ? "Fix the route"
        : task.mode === "mission"
          ? "Plan the mission"
          : "Build the route";

  return (
    <div>
      <TaskHeading prompt={task.prompt} speech={task.speakText} />
      {/* On wide screens the moves and Run sit beside the grid, so an iPad never scrolls to run. */}
      <div className="lg:grid lg:grid-cols-[minmax(0,1fr)_20rem] lg:items-start lg:gap-5">
        <div className="relative">
          <DirectionGrid cols={task.cols} rows={task.rows}>
            {task.blocked?.map((blocked) => (
              <GridMarker key={`blocked-${cellKey(blocked)}`} cell={blocked} cols={task.cols} rows={task.rows} z={8}>
                <div className="flex h-3/4 w-3/4 items-center justify-center rounded-xl border-2 border-rose-300 bg-rose-950/80 text-rose-200 shadow-inner">
                  <X className="h-1/2 w-1/2" strokeWidth={3} />
                </div>
              </GridMarker>
            ))}
            {task.checkpoints?.map((checkpoint) => (
              <GridMarker key={`checkpoint-${cellKey(checkpoint)}`} cell={checkpoint} cols={task.cols} rows={task.rows} z={9}>
                <div className="flex h-3/4 w-3/4 items-center justify-center rounded-xl border-2 border-dashed border-cyan-300 bg-cyan-300/10">
                  <PositionObjectVisual objectId={checkpoint.object} className="h-3/4 w-3/4" />
                </div>
              </GridMarker>
            ))}
            {task.shapeLandmarks?.map((landmark) => (
              <GridMarker key={`landmark-${cellKey(landmark)}`} cell={landmark} cols={task.cols} rows={task.rows} z={6}>
                <div className="flex h-4/5 w-4/5 items-center justify-center rounded-xl border-2 border-white/40 bg-white/10" aria-label={`${landmark.shape} landmark`}>
                  <ShapeVisual shape={landmark.shape} colour={LANDMARK_COLOUR[landmark.shape] ?? "#a78bfa"} className="h-4/5 w-4/5" />
                </div>
              </GridMarker>
            ))}
            {/* With landmarks, the goal is found by its shape, so it is not marked. */}
            {task.shapeLandmarks ? null : (
              <GridMarker cell={task.goal} cols={task.cols} rows={task.rows} z={5}>
                <div className="flex h-4/5 w-4/5 items-center justify-center rounded-xl border-2 border-dashed border-amber-300/70 bg-amber-300/10">
                  <PositionObjectVisual objectId={task.goal.object} className="h-3/4 w-3/4" />
                </div>
              </GridMarker>
            )}
            <GridMarker cell={cell} cols={task.cols} rows={task.rows} z={20}>
              <PositionObjectVisual objectId={task.object} className="h-4/5 w-4/5" />
            </GridMarker>
          </DirectionGrid>
          {status === "done" ? (
            <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
              <div className="sp-path-pop flex flex-col items-center gap-1 rounded-2xl bg-white/90 px-5 py-3 text-center shadow-xl">
                <Sparkles className="h-8 w-8 text-amber-500" />
                <span className="text-lg font-black text-indigo-950">Route complete!</span>
              </div>
            </div>
          ) : null}
        </div>

        <div className="mx-auto mt-4 max-w-xl lg:mt-0">
          {task.missionRule ? (
            <div className="mb-3 rounded-xl border-2 border-amber-300 bg-amber-50 px-4 py-3 text-center text-sm font-black text-amber-900">
              Mission rule: {task.missionRule}
            </div>
          ) : null}
          <div className="mb-2 flex items-center justify-between">
            <div>
              <span className="block text-xs font-black uppercase tracking-[0.16em] text-violet-700">{paletteWord}</span>
              <span className="mt-1 block text-xs font-semibold text-slate-500">
                {task.mode === "mission"
                  ? "Follow every mission rule and reach the goal. You can run this route once."
                  : "Any route works if it stays on the grid and reaches the goal."}
              </span>
            </div>
            <span className="whitespace-nowrap text-xs font-black text-slate-500">
              {moves.length}/{task.maxSteps} maximum
            </span>
          </div>
          <div className="mb-3 flex min-h-14 flex-wrap items-center gap-2 rounded-2xl border-2 border-dashed border-violet-200 bg-violet-50/60 p-2">
            {moves.length === 0 ? (
              <span className="px-2 text-sm font-semibold text-slate-500">Add moves to guide the traveller.</span>
            ) : (
              moves.map((direction, index) => {
                const Icon = ARROW_ICON[direction];
                return (
                  <span
                    key={`${direction}-${index}`}
                    className="flex items-center gap-1 rounded-xl border-2 border-violet-200 bg-white px-2.5 py-1.5 text-sm font-black text-indigo-950"
                  >
                    <span className="text-xs text-violet-500">{index + 1}</span>
                    <Icon className="h-4 w-4" strokeWidth={2.75} />
                  </span>
                );
              })
            )}
          </div>

          <div className="flex flex-wrap items-center justify-center gap-2">
            {task.palette.map((direction) => {
              const Icon = ARROW_ICON[direction];
              const disabled = status === "running" || status === "done" || attemptLocked || moves.length >= task.maxSteps;
              return (
                <button
                  key={direction}
                  type="button"
                  aria-label={`Add ${DIRECTION_WORD[direction]}`}
                  disabled={disabled}
                  onClick={() => add(direction)}
                  className="flex h-12 min-w-12 items-center justify-center gap-1 rounded-xl border-2 border-violet-300 bg-white px-3 text-indigo-950 transition hover:-translate-y-0.5 hover:border-cyan-400 hover:shadow-md active:scale-95 disabled:opacity-30"
                >
                  <Icon className="h-5 w-5" strokeWidth={2.75} />
                  <span className="text-sm font-black">{DIRECTION_WORD[direction]}</span>
                </button>
              );
            })}
          </div>

          <div className="mt-3 flex flex-wrap items-center justify-center gap-2">
            <button
              type="button"
              onClick={undo}
              disabled={status === "running" || status === "done" || attemptLocked || moves.length === 0}
              className="flex min-h-11 items-center gap-1.5 rounded-xl border-2 border-slate-200 bg-white px-4 font-black text-slate-700 transition hover:border-slate-300 active:scale-95 disabled:opacity-30"
            >
              <X className="h-4 w-4" strokeWidth={3} /> Undo
            </button>
            <button
              type="button"
              onClick={reset}
              disabled={status === "running" || status === "done" || attemptLocked}
              className="flex min-h-11 items-center gap-1.5 rounded-xl border-2 border-slate-200 bg-white px-4 font-black text-slate-700 transition hover:border-slate-300 active:scale-95 disabled:opacity-30"
            >
              <RotateCcw className="h-4 w-4" strokeWidth={3} /> Reset
            </button>
            <button
              type="button"
              onClick={run}
              disabled={status === "running" || status === "done" || attemptLocked || moves.length === 0}
              className="flex min-h-11 items-center gap-1.5 whitespace-nowrap rounded-xl bg-violet-700 px-6 font-black text-white shadow-lg transition hover:bg-violet-600 active:scale-95 disabled:opacity-40"
            >
              <Play className="h-4 w-4 fill-white" strokeWidth={3} /> Run route
            </button>
          </div>

          {status === "fail" ? (
            <p className="sp-path-shake mt-3 flex items-center justify-center gap-1.5 text-center text-sm font-black text-rose-600">
              <X className="h-4 w-4" strokeWidth={3} /> {task.feedback.wrong}
            </p>
          ) : null}
          {status === "done" ? (
            <p className="mt-3 flex items-center justify-center gap-1.5 text-center text-sm font-black text-emerald-600">
              <Check className="h-4 w-4" strokeWidth={3} /> {task.feedback.correct}
            </p>
          ) : null}
        </div>
      </div>
      {PATH_STYLE}
    </div>
  );
}

function routeTrail(start: Cell, route: Direction[]) {
  const cells: Array<{ cell: Cell; direction: Direction; step: number }> = [];
  let position = start;
  route.forEach((direction, index) => {
    const delta = DELTA[direction];
    position = { r: position.r + delta.dr, c: position.c + delta.dc };
    cells.push({ cell: position, direction, step: index + 1 });
  });
  return cells;
}

// Shared displayed-route recorder for future direction activities. The route
// is already planned, and students translate it into an ordered move sequence.
export function StarpathRouteRecordCard({
  task,
  onCorrect,
  onWrong,
}: {
  task: RouteRecordTask;
  onCorrect: (response?: string) => void;
  onWrong: (studentAnswer?: string) => void;
}) {
  const [moves, setMoves] = useState<Direction[]>([]);
  const [wrong, setWrong] = useState(false);
  const trail = routeTrail(task.start, task.route);
  // Level 1 lessons and quizzes: the controls sit beside the map, so Send directions stays on an
  // iPad screen. Tests set no level, so they keep the controls under the map.
  const beside = useLessonLevel() === 1;

  function add(direction: Direction) {
    if (moves.length >= task.route.length) return;
    setMoves((previous) => [...previous, direction]);
    setWrong(false);
  }

  function sendDirections() {
    const correct =
      moves.length === task.route.length
      && moves.every((direction, index) => direction === task.route[index]);
    if (correct) {
      onCorrect(JSON.stringify(moves));
      return;
    }
    setWrong(true);
    onWrong(moves.join(", "));
  }

  return (
    <div>
      <TaskHeading prompt={task.prompt} speech={task.speakText} />
      <div className="mb-4 rounded-xl border-2 border-cyan-300 bg-cyan-50 px-4 py-3 text-center text-sm font-black text-indigo-950">
        Read the glowing trail from step 1. Record the same moves for your friend.
      </div>
      <div className={beside ? "grid items-center gap-5 md:grid-cols-[minmax(0,1fr)_300px]" : undefined}>
        <DirectionGrid cols={task.cols} rows={task.rows}>
          {trail.map(({ cell, direction, step }) => {
            const Icon = ARROW_ICON[direction];
            return (
              <GridMarker key={`trail-${step}`} cell={cell} cols={task.cols} rows={task.rows} z={8}>
                <div className="flex h-3/5 w-3/5 items-center justify-center gap-0.5 rounded-lg border border-cyan-200 bg-cyan-300/30 text-cyan-50 shadow-[0_0_16px_rgba(34,211,238,0.45)]">
                  <span className="text-[10px] font-black">{step}</span>
                  <Icon className="h-3 w-3" strokeWidth={3} />
                </div>
              </GridMarker>
            );
          })}
          <GridMarker cell={task.goal} cols={task.cols} rows={task.rows} z={10}>
            <div className="flex h-4/5 w-4/5 items-center justify-center rounded-xl border-2 border-dashed border-amber-300/70 bg-amber-300/10">
              <PositionObjectVisual objectId={task.goal.object} className="h-3/4 w-3/4" />
            </div>
          </GridMarker>
          <GridMarker cell={task.start} cols={task.cols} rows={task.rows} z={20}>
            <PositionObjectVisual objectId={task.object} className="h-4/5 w-4/5" />
          </GridMarker>
        </DirectionGrid>

        <div className={beside ? "w-full" : "mx-auto mt-4 max-w-xl"}>
          <div className={[
            "mb-3 flex min-h-14 flex-wrap items-center gap-2 rounded-xl border-2 border-dashed bg-violet-50/60 p-2",
            wrong ? "sp-path-shake border-rose-400" : "border-violet-200",
          ].join(" ")}>
            {moves.length === 0 ? (
              <span className="px-2 text-sm font-semibold text-slate-500">
                Add the directions shown by the numbered trail.
              </span>
            ) : moves.map((direction, index) => {
              const Icon = ARROW_ICON[direction];
              return (
                <span key={`${direction}-${index}`} className="flex items-center gap-1 rounded-lg border-2 border-violet-200 bg-white px-2.5 py-1.5 text-sm font-black text-indigo-950">
                  <span className="text-xs text-violet-500">{index + 1}</span>
                  <Icon className="h-4 w-4" strokeWidth={2.75} />
                </span>
              );
            })}
          </div>

          <div className={beside ? "grid grid-cols-2 gap-2" : "flex flex-wrap items-center justify-center gap-2"}>
            {(Object.keys(ARROW_ICON) as Direction[]).map((direction) => {
              const Icon = ARROW_ICON[direction];
              return (
                <button
                  key={direction}
                  type="button"
                  disabled={moves.length >= task.route.length}
                  onClick={() => add(direction)}
                  className="flex h-12 min-w-12 items-center justify-center gap-1 rounded-xl border-2 border-violet-300 bg-white px-3 text-indigo-950 transition hover:-translate-y-0.5 hover:border-cyan-400 hover:shadow-md active:scale-95 disabled:opacity-30"
                >
                  <Icon className="h-5 w-5" strokeWidth={2.75} />
                  <span className="text-sm font-black">{DIRECTION_WORD[direction]}</span>
                </button>
              );
            })}
          </div>

          <div className={`mt-3 flex items-center justify-center gap-2 ${beside ? "flex-wrap" : ""}`}>
            <button
              type="button"
              onClick={() => setMoves((previous) => previous.slice(0, -1))}
              disabled={moves.length === 0}
              className="flex min-h-11 items-center gap-1.5 rounded-xl border-2 border-slate-200 bg-white px-4 font-black text-slate-700 disabled:opacity-30"
            >
              <X className="h-4 w-4" strokeWidth={3} /> Undo
            </button>
            <button
              type="button"
              onClick={() => {
                setMoves([]);
                setWrong(false);
              }}
              className="flex min-h-11 items-center gap-1.5 rounded-xl border-2 border-slate-200 bg-white px-4 font-black text-slate-700"
            >
              <RotateCcw className="h-4 w-4" strokeWidth={3} /> Reset
            </button>
            <button
              type="button"
              onClick={sendDirections}
              disabled={moves.length !== task.route.length}
              className={`flex min-h-11 items-center gap-1.5 rounded-xl bg-violet-700 px-6 font-black text-white shadow-lg transition hover:bg-violet-600 active:scale-95 disabled:opacity-40 ${beside ? "w-full justify-center" : ""}`}
            >
              <Send className="h-4 w-4" strokeWidth={3} /> Send directions
            </button>
          </div>
        </div>
      </div>
      {PATH_STYLE}
    </div>
  );
}

const ROUTE_TONE = [
  { name: "A", trail: "border-amber-200 bg-amber-300/40 text-amber-50", button: "border-amber-400" },
  { name: "B", trail: "border-sky-200 bg-sky-300/40 text-sky-50", button: "border-sky-400" },
] as const;

/** Week 8 Lesson 3: two routes to the same goal, one trail each, and "Which route is shorter?" (L1-17). */
export function StarpathRouteCompareCard({ task, onCorrect, onWrong }: { task: RouteCompareTask; onCorrect: (response?: string) => void; onWrong: (studentAnswer?: string) => void }) {
  const [picked, setPicked] = useState<0 | 1 | null>(null);
  function choose(route: 0 | 1) {
    if (picked !== null) return;
    setPicked(route);
    if (route === task.shorter) onCorrect(`Route ${ROUTE_TONE[route].name}`);
    else onWrong(`Route ${ROUTE_TONE[route].name}`);
  }
  return (
    <div>
      <TaskHeading prompt={task.prompt} speech={task.speakText} />
      <div className="grid gap-4 md:grid-cols-2">
        {task.routes.map((route, index) => (
          <div key={index} className="flex flex-col gap-2">
            <div className="text-center text-sm font-black uppercase tracking-[0.16em] text-indigo-950">Route {ROUTE_TONE[index]!.name}</div>
            <DirectionGrid cols={task.cols} rows={task.rows}>
              {routeTrail(task.start, route).map(({ cell, direction, step }) => {
                const Icon = ARROW_ICON[direction];
                return (
                  <GridMarker key={`trail-${index}-${step}`} cell={cell} cols={task.cols} rows={task.rows} z={8 + step}>
                    <div className={`flex h-3/5 w-3/5 items-center justify-center gap-0.5 rounded-lg border shadow-[0_0_12px_rgba(255,255,255,0.35)] ${ROUTE_TONE[index]!.trail}`}>
                      <Icon className="h-4 w-4" strokeWidth={3} />
                    </div>
                  </GridMarker>
                );
              })}
              <GridMarker cell={task.goal} cols={task.cols} rows={task.rows} z={5}>
                <div className="flex h-4/5 w-4/5 items-center justify-center rounded-xl border-2 border-dashed border-amber-300/70 bg-amber-300/10">
                  <PositionObjectVisual objectId={task.goal.object} className="h-3/4 w-3/4" />
                </div>
              </GridMarker>
              <GridMarker cell={task.start} cols={task.cols} rows={task.rows} z={30}>
                <PositionObjectVisual objectId={task.object} className="h-4/5 w-4/5" />
              </GridMarker>
            </DirectionGrid>
            <button type="button" onClick={() => choose(index as 0 | 1)} disabled={picked !== null}
              className={`min-h-[56px] rounded-2xl border-2 border-b-[6px] bg-white text-lg font-black text-indigo-950 disabled:opacity-60 ${ROUTE_TONE[index]!.button}`}>
              Route {ROUTE_TONE[index]!.name} is shorter
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}
