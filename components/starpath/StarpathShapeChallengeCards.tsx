"use client";

import DragPiece from "@/components/drag/DragPiece";
import { useEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import { Check } from "lucide-react";
import OptionReadAloudButton from "@/components/OptionReadAloudButton";
import type { PracticeTask, StarpathShape } from "@/data/activities/year1/practice-task";
import { ShapeVisual, TaskHeading, SceneObjectVisual } from "@/components/starpath/StarpathShapeTaskCard";
import { SHAPE_OBJECTS, type ShapeObjectId } from "@/data/activities/starpath/ground/shape-objects";

type FoundationShape = StarpathShape;
type ShapeTapAllTask = Extract<PracticeTask, { kind: "starpathShapeTapAll" }>;
type OddOneOutTask = Extract<PracticeTask, { kind: "starpathOddOneOut" }>;
type CollectMissionTask = Extract<PracticeTask, { kind: "starpathCollectMission" }>;
type ObjectShapeTask = Extract<PracticeTask, { kind: "starpathObjectShape" }>;
type ShapeNameTask = Extract<PracticeTask, { kind: "starpathShapeName" }>;
type ShapeCompareTask = Extract<PracticeTask, { kind: "starpathShapeCompare" }>;
type FamilySortTask = Extract<PracticeTask, { kind: "starpathFamilySort" }>;
type WhatChangedTask = Extract<PracticeTask, { kind: "starpathWhatChanged" }>;
type ShapeSprintTask = Extract<PracticeTask, { kind: "starpathShapeSprint" }>;

const SHAPE_ICON_COLOUR: Record<FoundationShape, string> = {
  circle: "#67e8f9",
  oval: "#c4b5fd",
  triangle: "#fde047",
  square: "#86efac",
  rectangle: "#f9a8d4",
};

const SHAKE_STYLE = (
  <style>{`
    @keyframes sp-shake { 0%,100%{transform:translateX(0)} 20%{transform:translateX(-5px)} 40%{transform:translateX(5px)} 60%{transform:translateX(-4px)} 80%{transform:translateX(4px)} }
    .sp-shake { animation: sp-shake 0.42s ease-in-out; }
    @media (prefers-reduced-motion: reduce) { .sp-shake { animation: none; } }
  `}</style>
);

// A cosmic "tap every triangle" scene. The task completes once every item of the target shape has
// been found; a wrong tap shakes, ends the try and opens the wrong-answer sheet (Show me why).
export function StarpathShapeTapAllCard({
  task,
  onComplete,
  onWrong,
}: {
  task: ShapeTapAllTask;
  onComplete: () => void;
  onWrong: (response?: string) => void;
}) {
  const targetIds = useMemo(
    () => task.items.filter((item) => item.shape === task.targetShape).map((item) => item.id),
    [task]
  );
  const [found, setFound] = useState<Set<string>>(() => new Set());
  const [wrongId, setWrongId] = useState<string | null>(null);
  const doneRef = useRef(false);

  function tapItem(item: ShapeTapAllTask["items"][number]) {
    if (doneRef.current) return;
    if (item.shape === task.targetShape) {
      if (found.has(item.id)) return;
      const next = new Set(found);
      next.add(item.id);
      setFound(next);
      if (next.size === targetIds.length) {
        doneRef.current = true;
        setTimeout(onComplete, 380);
      }
    } else {
      doneRef.current = true;
      setWrongId(item.id);
      onWrong(item.shape);
    }
  }

  return (
    <div>
      <TaskHeading prompt={task.prompt} speech={task.speakText} />
      <div className="relative overflow-hidden rounded-2xl border-2 border-violet-200 bg-gradient-to-b from-indigo-950 via-violet-900 to-slate-950 p-4 shadow-inner sm:p-5">
        <div
          className="pointer-events-none absolute inset-0 opacity-50"
          aria-hidden="true"
          style={{ backgroundImage: "radial-gradient(circle, white 1px, transparent 1px)", backgroundSize: "30px 30px" }}
        />
        <div className="relative mb-3 flex items-center justify-center gap-2 text-center text-xs font-black uppercase tracking-[0.16em] text-cyan-200">
          Found {found.size} of {targetIds.length}
        </div>
        <div className="relative grid grid-cols-3 gap-3 sm:grid-cols-4">
          {task.items.map((item) => {
            const isFound = found.has(item.id);
            const isWrong = wrongId === item.id;
            return (
              <button
                key={item.id}
                type="button"
                aria-label={item.shape}
                onClick={() => tapItem(item)}
                className={[
                  "relative flex min-h-24 items-center justify-center rounded-2xl border-2 p-2 transition active:scale-[0.97]",
                  isFound
                    ? "border-emerald-300 bg-emerald-400/20"
                    : "border-white/25 bg-white/10 hover:-translate-y-1 hover:border-cyan-300 hover:bg-white/20",
                  isWrong ? "sp-shake border-rose-400 bg-rose-500/20" : "",
                ].join(" ")}
              >
                <ShapeVisual shape={item.shape} colour={item.colour} className="h-16 w-16 sm:h-20 sm:w-20" />
                {isFound ? (
                  <span className="absolute right-1.5 top-1.5 flex h-6 w-6 items-center justify-center rounded-full bg-emerald-400 text-indigo-950 shadow">
                    <Check className="h-4 w-4" strokeWidth={3} />
                  </span>
                ) : null}
              </button>
            );
          })}
        </div>
      </div>
      {SHAKE_STYLE}
    </div>
  );
}

// A1 (Lesson 3) — Which One Doesn't Belong? Single-choice: tap the odd shape.
export function StarpathOddOneOutCard({
  task,
  onCorrect,
  onWrong,
}: {
  task: OddOneOutTask;
  onCorrect: (response?: string) => void;
  onWrong: (response?: string) => void;
}) {
  return (
    <div>
      <TaskHeading prompt={task.prompt} speech={task.speakText} />
      <div data-drop-target="alien" className="mx-auto mb-4 flex max-w-md items-center justify-center gap-3 rounded-2xl border-4 border-dashed border-lime-300 bg-gradient-to-b from-indigo-950 to-violet-900 p-3">
        <svg viewBox="0 0 80 80" aria-hidden="true" className="h-20 w-20"><path d="M24 12L18 2M56 12l6-10" stroke="#84cc16" strokeWidth="5" strokeLinecap="round" /><ellipse cx="40" cy="44" rx="30" ry="32" fill="#84cc16" stroke="#3f6212" strokeWidth="3" /><ellipse cx="28" cy="38" rx="8" ry="11" fill="#1e293b" /><ellipse cx="52" cy="38" rx="8" ry="11" fill="#1e293b" /><circle cx="30" cy="34" r="3" fill="#fff" /><circle cx="54" cy="34" r="3" fill="#fff" /><path d="M28 60q12 10 24 0" fill="none" stroke="#1e293b" strokeWidth="4" strokeLinecap="round" /></svg>
        <span className="text-lg font-black text-lime-100">Give me the odd one out!</span>
      </div>
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        {task.options.map((option, index) => (
          <div key={option.id} className="relative">
            <DragPiece
              label={task.silentOptions ? `Shape ${index + 1}` : option.shape}
              onPlace={(target) => { if (target === "alien" || target === null) { if (option.id === task.oddOptionId) onCorrect(String(option.id)); else onWrong(String(option.id)); } }}
              className="relative flex h-full min-h-40 w-full items-center justify-center rounded-2xl border-2 border-b-[7px] border-violet-300 bg-white p-4"
            >
              <ShapeVisual shape={option.shape} colour={option.colour} className="h-24 w-24" />
            </DragPiece>
            {task.silentOptions ? null : <OptionReadAloudButton text={option.shape} className="absolute right-3 top-3" />}
          </div>
        ))}
      </div>
    </div>
  );
}

export function StarpathShapeCompareCard({
  task,
  onCorrect,
  onWrong,
}: {
  task: ShapeCompareTask;
  onCorrect: (response?: string) => void;
  onWrong: (response?: string) => void;
}) {
  return (
    <div>
      <TaskHeading prompt={task.prompt} speech={task.speakText} />
      <div className="mx-auto grid max-w-3xl grid-cols-2 gap-4">
        {[task.left, task.right].map((item, index) => (
          <div
            key={`${item.shape}-${index}`}
            className="flex min-h-44 items-center justify-center rounded-2xl border-2 border-violet-200 bg-white p-4 shadow-sm"
          >
            <div style={{ transform: `rotate(${item.rotation}deg)` }}>
              <ShapeVisual
                shape={item.shape}
                colour={item.colour}
                scale={item.scale}
                className="h-28 w-28 sm:h-36 sm:w-36"
              />
            </div>
          </div>
        ))}
      </div>
      <div className="mx-auto mt-5 grid max-w-xl grid-cols-2 gap-4">
        {(["same", "different"] as const).map((answer) => (
          <button
            key={answer}
            type="button"
            onClick={() => (answer === task.answer ? onCorrect(String(answer)) : onWrong(String(answer)))}
            className="relative min-h-16 rounded-2xl border-2 border-violet-200 bg-white px-5 text-xl font-black capitalize text-indigo-950 shadow-sm transition hover:-translate-y-0.5 hover:border-cyan-400 hover:shadow-lg active:scale-[0.98]"
          >
            {answer}
            <OptionReadAloudButton text={answer} className="absolute right-2 top-1/2 -translate-y-1/2" />
          </button>
        ))}
      </div>
    </div>
  );
}

// A (Lesson 1) — Name the Shape: shape shown, pick its name (word). Reinforces
// vocabulary — distinct from Match, which is picture -> picture.
export function StarpathShapeNameCard({
  task,
  onCorrect,
  onWrong,
}: {
  task: ShapeNameTask;
  onCorrect: (response?: string) => void;
  onWrong: (response?: string) => void;
}) {
  return (
    <div>
      <TaskHeading prompt={task.prompt} speech={task.speakText} />
      <div className="mx-auto mb-5 flex w-full max-w-xs flex-col items-center rounded-2xl border-2 border-cyan-300 bg-cyan-50 p-4">
        <span className="text-xs font-black uppercase tracking-[0.16em] text-cyan-800">Name this shape</span>
        <ShapeVisual shape={task.shape} colour="#a5f3fc" className="mt-1 h-28 w-28" />
      </div>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        {task.options.map((option) => (
          <div key={option.id} className="relative">
            <button
              type="button"
              onClick={() => (option.id === task.correctOptionId ? onCorrect(String(option.id)) : onWrong(String(option.id)))}
              className="relative w-full flex min-h-16 items-center justify-center rounded-2xl border-2 border-violet-200 bg-white px-4 shadow-sm transition hover:-translate-y-0.5 hover:border-cyan-400 hover:shadow-lg active:scale-[0.98]"
            >
              <span className="text-xl font-black capitalize text-indigo-950">{option.name}</span>
            </button>
            <OptionReadAloudButton text={option.name} className="absolute right-2 top-1/2 -translate-y-1/2" />
          </div>
        ))}
      </div>
    </div>
  );
}

// A1 (Lesson 2) — Space Object Match: one cosmic object, which shape is it?
export function StarpathObjectShapeCard({
  task,
  onCorrect,
  onWrong,
}: {
  task: ObjectShapeTask;
  onCorrect: (response?: string) => void;
  onWrong: (response?: string) => void;
}) {
  const objectId = task.objectId as ShapeObjectId;
  return (
    <div>
      <TaskHeading prompt={task.prompt} speech={task.speakText} />
      <div className="mx-auto mb-5 flex w-full max-w-xs flex-col items-center rounded-2xl border-2 border-violet-200 bg-gradient-to-b from-indigo-950 via-violet-900 to-slate-950 p-4 text-white shadow-inner">
        <span className="text-xs font-black uppercase tracking-[0.16em] text-cyan-200">Space object</span>
        <SceneObjectVisual objectId={objectId} />
        <span className="mt-1 text-base font-black">{SHAPE_OBJECTS[objectId].label}</span>
      </div>
      <div className="grid grid-cols-3 gap-4">
        {task.options.map((option) => (
          <div key={option.id} className="relative">
            <button
              type="button"
              aria-label={option.shape}
              onClick={() => (option.id === task.correctOptionId ? onCorrect(String(option.id)) : onWrong(String(option.id)))}
              className="relative w-full flex min-h-36 items-center justify-center rounded-2xl border-2 border-violet-200 bg-white p-3 shadow-sm transition hover:-translate-y-1 hover:border-cyan-400 hover:shadow-lg active:scale-[0.98]"
            >
              <ShapeVisual shape={option.shape} colour={option.colour} className="h-20 w-20 sm:h-24 sm:w-24" />
            </button>
            <OptionReadAloudButton text={option.shape} className="absolute right-2 top-2" />
          </div>
        ))}
      </div>
    </div>
  );
}

// A3 (Lesson 3) — Cosmic Mission: collect exactly what Geospin asks for. The task completes when
// every request is filled; a shape that is not needed (or already complete) shakes, ends the try
// and opens the wrong-answer sheet (Show me why).
export function StarpathCollectMissionCard({
  task,
  onComplete,
  onWrong,
}: {
  task: CollectMissionTask;
  onComplete: () => void;
  onWrong: (response?: string) => void;
}) {
  const [collected, setCollected] = useState<Set<string>>(() => new Set());
  const [wrongId, setWrongId] = useState<string | null>(null);
  const doneRef = useRef(false);

  const needByShape = useMemo(() => {
    const map = new Map<FoundationShape, number>();
    for (const request of task.requests) map.set(request.shape, request.count);
    return map;
  }, [task.requests]);

  const gotByShape = useMemo(() => {
    const map = new Map<FoundationShape, number>();
    for (const item of task.items) {
      if (collected.has(item.id)) map.set(item.shape, (map.get(item.shape) ?? 0) + 1);
    }
    return map;
  }, [collected, task.items]);

  function tapItem(item: CollectMissionTask["items"][number]) {
    if (doneRef.current || collected.has(item.id)) return;
    const need = needByShape.get(item.shape) ?? 0;
    const got = gotByShape.get(item.shape) ?? 0;
    if (need > 0 && got < need) {
      const next = new Set(collected);
      next.add(item.id);
      setCollected(next);
      const nowGot = new Map(gotByShape);
      nowGot.set(item.shape, got + 1);
      const complete = task.requests.every((request) => (nowGot.get(request.shape) ?? 0) >= request.count);
      if (complete) {
        doneRef.current = true;
        setTimeout(onComplete, 380);
      }
    } else {
      doneRef.current = true;
      setWrongId(item.id);
      onWrong(item.shape);
    }
  }

  return (
    <div>
      <TaskHeading prompt={task.prompt} speech={task.speakText} />
      <div className="mb-4 rounded-2xl border-2 border-cyan-300 bg-cyan-50 p-3">
        <div className="mb-2 text-center text-xs font-black uppercase tracking-[0.16em] text-cyan-800">Geospin needs</div>
        <div className="flex flex-wrap items-center justify-center gap-3">
          {task.requests.map((request) => {
            const got = gotByShape.get(request.shape) ?? 0;
            const done = got >= request.count;
            return (
              <div
                key={request.shape}
                className={[
                  "flex items-center gap-2 rounded-xl border-2 px-3 py-2",
                  done ? "border-emerald-300 bg-emerald-50" : "border-violet-200 bg-white",
                ].join(" ")}
              >
                <ShapeVisual shape={request.shape} colour={SHAPE_ICON_COLOUR[request.shape]} className="h-8 w-8" />
                <span className="text-base font-black text-indigo-950">
                  {got}/{request.count}
                </span>
                {done ? (
                  <span className="flex h-5 w-5 items-center justify-center rounded-full bg-emerald-400 text-indigo-950">
                    <Check className="h-3.5 w-3.5" strokeWidth={3} />
                  </span>
                ) : null}
              </div>
            );
          })}
        </div>
      </div>
      <div className="relative overflow-hidden rounded-2xl border-2 border-violet-200 bg-gradient-to-b from-indigo-950 via-violet-900 to-slate-950 p-4 shadow-inner sm:p-5">
        <div
          className="pointer-events-none absolute inset-0 opacity-50"
          aria-hidden="true"
          style={{ backgroundImage: "radial-gradient(circle, white 1px, transparent 1px)", backgroundSize: "30px 30px" }}
        />
        <div className="relative grid grid-cols-3 gap-3 sm:grid-cols-4">
          {task.items.map((item) => {
            const isCollected = collected.has(item.id);
            const isWrong = wrongId === item.id;
            return (
              <button
                key={item.id}
                type="button"
                aria-label={item.shape}
                onClick={() => tapItem(item)}
                className={[
                  "relative flex min-h-24 items-center justify-center rounded-2xl border-2 p-2 transition active:scale-[0.97]",
                  isCollected
                    ? "border-emerald-300 bg-emerald-400/20 opacity-70"
                    : "border-white/25 bg-white/10 hover:-translate-y-1 hover:border-cyan-300 hover:bg-white/20",
                  isWrong ? "sp-shake border-rose-400 bg-rose-500/20" : "",
                ].join(" ")}
              >
                <ShapeVisual shape={item.shape} colour={item.colour} className="h-16 w-16 sm:h-20 sm:w-20" />
                {isCollected ? (
                  <span className="absolute right-1.5 top-1.5 flex h-6 w-6 items-center justify-center rounded-full bg-emerald-400 text-indigo-950 shadow">
                    <Check className="h-4 w-4" strokeWidth={3} />
                  </span>
                ) : null}
              </button>
            );
          })}
        </div>
      </div>
      {SHAKE_STYLE}
    </div>
  );
}

const SHAPE_WORD: Record<FoundationShape, string> = {
  circle: "Circle",
  oval: "Oval",
  triangle: "Triangle",
  square: "Square",
  rectangle: "Rectangle",
};

// W3 L1 — Sorting Station. A queue of shapes; drag the current one into its family bin (or tap the
// bin). Completes once every shape in the queue has found its family; a wrong bin shakes, ends the
// try and opens the wrong-answer sheet (Show me why).
export function StarpathFamilySortCard({
  task,
  onComplete,
  onWrong,
}: {
  task: FamilySortTask;
  onComplete: () => void;
  onWrong: (response?: string) => void;
}) {
  const [placed, setPlaced] = useState(0);
  const [wrongBin, setWrongBin] = useState<string | null>(null);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const dragStart = useRef<{ x: number; y: number } | null>(null);
  const doneRef = useRef(false);
  const current = task.items[placed];

  function place(binShape: FoundationShape) {
    if (doneRef.current || !current) return;
    if (binShape === current.shape) {
      const next = placed + 1;
      setPlaced(next);
      if (next >= task.items.length) {
        doneRef.current = true;
        setTimeout(onComplete, 420);
      }
    } else {
      doneRef.current = true;
      setWrongBin(binShape);
      onWrong(`${SHAPE_WORD[binShape]} family`);
    }
  }

  function finishDrop(clientX: number, clientY: number) {
    const dropTarget = document
      .elementFromPoint(clientX, clientY)
      ?.closest<HTMLElement>("[data-shape-drop]");
    setOffset({ x: 0, y: 0 });
    dragStart.current = null;
    if (dropTarget?.dataset.shapeDrop) place(dropTarget.dataset.shapeDrop as FoundationShape);
  }

  return (
    <div>
      <TaskHeading prompt={task.prompt} speech={task.speakText} />
      <div className="relative mb-5 flex min-h-40 items-center justify-center overflow-hidden rounded-2xl border border-dashed border-cyan-300 bg-cyan-50/70 p-3">
        <div className="absolute left-3 top-2 text-xs font-black uppercase tracking-[0.16em] text-cyan-700">
          Sorted {placed} of {task.items.length}
        </div>
        {current ? (
          <button
            type="button"
            aria-label={`Drag the ${current.shape}`}
            onPointerDown={(event: ReactPointerEvent<HTMLButtonElement>) => {
              dragStart.current = { x: event.clientX, y: event.clientY };
              event.currentTarget.setPointerCapture(event.pointerId);
            }}
            onPointerMove={(event) => {
              if (!dragStart.current) return;
              setOffset({ x: event.clientX - dragStart.current.x, y: event.clientY - dragStart.current.y });
            }}
            onPointerUp={(event) => finishDrop(event.clientX, event.clientY)}
            onPointerCancel={() => {
              dragStart.current = null;
              setOffset({ x: 0, y: 0 });
            }}
            className="touch-none cursor-grab rounded-2xl border-2 border-violet-300 bg-white p-2 shadow-lg active:cursor-grabbing"
            style={{ transform: `translate3d(${offset.x}px, ${offset.y}px, 0)`, zIndex: offset.x || offset.y ? 20 : 1 }}
          >
            <ShapeVisual shape={current.shape} colour={current.colour} scale={current.scale} className="h-24 w-28" />
          </button>
        ) : (
          <span className="flex items-center gap-2 text-lg font-black text-emerald-700">
            <Check className="h-6 w-6" strokeWidth={3} /> Station cleared!
          </span>
        )}
      </div>
      <div className={`grid grid-cols-2 gap-3 ${task.bins.length > 4 ? "sm:grid-cols-5" : "sm:grid-cols-4"}`}>
        {task.bins.map((shape) => (
          <button
            key={shape}
            type="button"
            data-shape-drop={shape}
            onClick={() => place(shape)}
            className={[
              "flex min-h-32 flex-col items-center justify-center rounded-2xl border-2 p-3 shadow-sm transition",
              wrongBin === shape
                ? "sp-shake border-rose-400 bg-rose-50"
                : "border-indigo-200 bg-gradient-to-b from-indigo-50 to-violet-100 hover:border-cyan-400 hover:shadow-md",
            ].join(" ")}
          >
            <ShapeVisual shape={shape} colour={SHAPE_ICON_COLOUR[shape]} className="h-12 w-12" />
            <span className="mt-2 text-sm font-black text-indigo-950">{SHAPE_WORD[shape]} family</span>
          </button>
        ))}
      </div>
      <p className="mt-3 text-center text-sm font-semibold text-slate-600">Drag the shape to its family, or tap the bin.</p>
      {SHAKE_STYLE}
    </div>
  );
}

// W3 L2 — What Changed? Same shape shown twice; exactly one thing changed.
// Reinforces that colour and size do not change what a shape is.
const WHAT_CHANGED_OPTIONS: Array<{ id: WhatChangedTask["answer"]; label: string }> = [
  { id: "colour", label: "The colour" },
  { id: "size", label: "The size" },
  { id: "shape", label: "A different shape" },
];

export function StarpathWhatChangedCard({
  task,
  onCorrect,
  onWrong,
}: {
  task: WhatChangedTask;
  onCorrect: (response?: string) => void;
  onWrong: (response?: string) => void;
}) {
  return (
    <div>
      <TaskHeading prompt={task.prompt} speech={task.speakText} />
      <div className="mx-auto mb-5 flex max-w-2xl items-center justify-center gap-4">
        {[task.before, task.after].map((view, index) => (
          <div key={index} className="flex flex-col items-center gap-1">
            <span className="text-xs font-black uppercase tracking-[0.16em] text-cyan-700">
              {index === 0 ? "Before" : "After"}
            </span>
            <div className="flex h-36 w-36 items-center justify-center rounded-2xl border-2 border-violet-200 bg-white p-3 shadow-sm">
              <ShapeVisual shape={view.shape} colour={view.colour} scale={view.scale} className="h-28 w-28" />
            </div>
          </div>
        ))}
      </div>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        {WHAT_CHANGED_OPTIONS.map((option) => (
          <button
            key={option.id}
            type="button"
            onClick={() => (option.id === task.answer ? onCorrect(String(option.id)) : onWrong(String(option.id)))}
            className="relative flex min-h-16 items-center justify-center rounded-2xl border-2 border-violet-200 bg-white px-4 shadow-sm transition hover:-translate-y-0.5 hover:border-cyan-400 hover:shadow-lg active:scale-[0.98]"
          >
            <span className="text-lg font-black text-indigo-950">{option.label}</span>
            <OptionReadAloudButton text={option.label} className="absolute right-2 top-1/2 -translate-y-1/2" />
          </button>
        ))}
      </div>
    </div>
  );
}

// W3 L3 capstone — Shape Sprint. A gentle speed round: after a "ready" gate, find as many of the
// target shape as you can before the fuel runs out, and the round ends in celebration. A wrong tap
// shakes, stops the round and opens the wrong-answer sheet (Show me why).
export function StarpathShapeSprintCard({
  task,
  onComplete,
  onWrong,
}: {
  task: ShapeSprintTask;
  onComplete: () => void;
  onWrong: (response?: string) => void;
}) {
  const total = useMemo(
    () => task.items.filter((item) => item.shape === task.targetShape).length,
    [task]
  );
  const [phase, setPhase] = useState<"ready" | "playing" | "done">("ready");
  const [found, setFound] = useState<Set<string>>(() => new Set());
  const [wrongId, setWrongId] = useState<string | null>(null);
  const [remaining, setRemaining] = useState(task.seconds);
  const finishedRef = useRef(false);

  const finish = () => {
    if (finishedRef.current) return;
    finishedRef.current = true;
    setPhase("done");
    setTimeout(onComplete, 1300);
  };

  useEffect(() => {
    if (phase !== "playing") return;
    const start = Date.now();
    const timer = window.setInterval(() => {
      if (finishedRef.current) return window.clearInterval(timer);
      const left = task.seconds - (Date.now() - start) / 1000;
      if (left <= 0) {
        setRemaining(0);
        window.clearInterval(timer);
        finish();
      } else {
        setRemaining(left);
      }
    }, 100);
    return () => window.clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase]);

  function tapItem(item: ShapeSprintTask["items"][number]) {
    if (phase !== "playing" || finishedRef.current) return;
    if (item.shape === task.targetShape) {
      if (found.has(item.id)) return;
      const next = new Set(found);
      next.add(item.id);
      setFound(next);
      if (next.size >= total) finish();
    } else {
      finishedRef.current = true;
      setWrongId(item.id);
      onWrong(item.shape);
    }
  }

  if (phase === "ready") {
    return (
      <div className="rounded-2xl border-2 border-violet-200 bg-gradient-to-b from-violet-50 to-cyan-50 p-6 text-center sm:p-8">
        <TaskHeading prompt={task.prompt} speech={task.speakText} />
        <div className="mx-auto my-4 flex h-32 w-32 items-center justify-center rounded-2xl border-2 border-cyan-300 bg-white shadow-sm">
          <ShapeVisual shape={task.targetShape} colour={SHAPE_ICON_COLOUR[task.targetShape]} className="h-24 w-24" />
        </div>
        <p className="text-base font-bold text-slate-700">
          Find as many <span className="capitalize">{task.targetShape}s</span> as you can in {task.seconds} seconds!
        </p>
        <button
          type="button"
          onClick={() => setPhase("playing")}
          className="mx-auto mt-5 block min-h-12 rounded-2xl bg-violet-700 px-8 py-3 text-lg font-black text-white shadow-lg transition hover:bg-violet-600 active:scale-[0.98]"
        >
          Start the sprint
        </button>
      </div>
    );
  }

  if (phase === "done") {
    return (
      <div className="rounded-2xl border-2 border-emerald-300 bg-emerald-50 p-8 text-center">
        <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-emerald-400 text-white shadow">
          <Check className="h-9 w-9" strokeWidth={3} />
        </div>
        <h2 className="mt-4 text-2xl font-black text-emerald-900 sm:text-3xl">
          You found {found.size} of {total} <span className="capitalize">{task.targetShape}s</span>!
        </h2>
        <p className="mt-1 text-base font-bold text-emerald-700">{task.feedback.correct}</p>
      </div>
    );
  }

  const barPct = Math.max(0, (remaining / task.seconds) * 100);
  return (
    <div>
      <TaskHeading prompt={task.prompt} speech={task.speakText} />
      <div className="mx-auto mb-3 flex max-w-3xl items-center gap-3">
        <div className="h-3 flex-1 overflow-hidden rounded-full bg-violet-100">
          <div
            className={[
              "h-full rounded-full transition-[width] duration-100 ease-linear",
              barPct > 33 ? "bg-gradient-to-r from-violet-500 to-cyan-400" : "bg-gradient-to-r from-amber-400 to-rose-400",
            ].join(" ")}
            style={{ width: `${barPct}%` }}
          />
        </div>
        <span className="w-16 text-right font-mono text-sm font-black tabular-nums text-violet-800">
          {Math.ceil(remaining)}s · {found.size}/{total}
        </span>
      </div>
      <div className="relative overflow-hidden rounded-2xl border-2 border-violet-200 bg-gradient-to-b from-indigo-950 via-violet-900 to-slate-950 p-4 shadow-inner sm:p-5">
        <div
          className="pointer-events-none absolute inset-0 opacity-50"
          aria-hidden="true"
          style={{ backgroundImage: "radial-gradient(circle, white 1px, transparent 1px)", backgroundSize: "30px 30px" }}
        />
        <div className="relative grid grid-cols-3 gap-3 sm:grid-cols-5">
          {task.items.map((item) => {
            const isFound = found.has(item.id);
            const isWrong = wrongId === item.id;
            return (
              <button
                key={item.id}
                type="button"
                aria-label={item.shape}
                onClick={() => tapItem(item)}
                className={[
                  "relative flex min-h-20 items-center justify-center rounded-2xl border-2 p-2 transition active:scale-[0.97]",
                  isFound
                    ? "border-emerald-300 bg-emerald-400/20"
                    : "border-white/25 bg-white/10 hover:-translate-y-1 hover:border-cyan-300 hover:bg-white/20",
                  isWrong ? "sp-shake border-rose-400 bg-rose-500/20" : "",
                ].join(" ")}
              >
                <ShapeVisual shape={item.shape} colour={item.colour} className="h-14 w-14 sm:h-16 sm:w-16" />
                {isFound ? (
                  <span className="absolute right-1 top-1 flex h-5 w-5 items-center justify-center rounded-full bg-emerald-400 text-indigo-950 shadow">
                    <Check className="h-3.5 w-3.5" strokeWidth={3} />
                  </span>
                ) : null}
              </button>
            );
          })}
        </div>
      </div>
      {SHAKE_STYLE}
    </div>
  );
}
