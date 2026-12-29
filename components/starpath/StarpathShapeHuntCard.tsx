"use client";

import { type KeyboardEvent, useMemo, useRef, useState } from "react";
import { Check } from "lucide-react";
import ReadAloudBtn from "@/components/ReadAloudBtn";
import { SlimTypedAnswer } from "@/components/drag/SlimTypedAnswer";
import { ShapeVisual, TaskHeading } from "@/components/starpath/StarpathShapeTaskCard";
import type { PracticeTask, StarpathShape } from "@/data/activities/year1/practice-task";
import { SHAPE_PLURAL } from "@/data/activities/starpath/level1/shared";
import {
  HUNT_VIEWBOX,
  getHuntScene,
  huntCornerRadius,
  type ShapeHuntPiece,
} from "@/data/activities/starpath/level1/shape-hunt-scenes";

type ShapeHuntTask = Extract<PracticeTask, { kind: "starpathShapeHunt" }>;

const SHAPE_ICON_COLOUR: Record<StarpathShape, string> = {
  circle: "#67e8f9",
  oval: "#c4b5fd",
  triangle: "#fde047",
  square: "#86efac",
  rectangle: "#f9a8d4",
};
/** Pieces smaller than this (viewBox units, about 24 px on screen) get a bigger invisible tap target. */
const MIN_TARGET = 8;

const HUNT_STYLE = (
  <style>{`
    @keyframes sp-hunt-shake { 0%,100%{transform:translateX(0)} 25%{transform:translateX(-1.6px)} 75%{transform:translateX(1.6px)} }
    .sp-hunt-shake { animation: sp-hunt-shake 0.36s ease-in-out; transform-box: fill-box; transform-origin: center; }
    @keyframes sp-hunt-pop { 0%{transform:scale(0.6);opacity:0} 60%{transform:scale(1.08);opacity:1} 100%{transform:scale(1);opacity:1} }
    .sp-hunt-pop { animation: sp-hunt-pop 0.4s ease-out; }
    .sp-hunt-piece { outline: none; }
    .sp-hunt-piece:focus-visible > :first-child { stroke: #f59e0b; stroke-width: 2.6px; }
    @media (prefers-reduced-motion: reduce) { .sp-hunt-shake, .sp-hunt-pop { animation: none; } }
  `}</style>
);

function HuntPiece({
  piece,
  label,
  found,
  wrong,
  onTap,
}: {
  piece: ShapeHuntPiece;
  /** What a screen reader says for this piece ("triangle 3"). */
  label: string;
  found: boolean;
  wrong: boolean;
  onTap: () => void;
}) {
  const cx = piece.x + piece.w / 2;
  const cy = piece.y + piece.h / 2;
  const rotate = piece.rotation ? `rotate(${piece.rotation} ${cx} ${cy})` : undefined;
  const stroke = found ? "#059669" : "#312e81";
  const strokeWidth = found ? 2.4 : 1.1;
  const fillOpacity = found ? 0.5 : 1;
  const shared = {
    fill: piece.colour,
    fillOpacity,
    stroke,
    strokeWidth,
    strokeLinejoin: "round" as const,
    transform: rotate,
    onClick: onTap,
    style: { cursor: "pointer" as const },
  };

  let shapeEl;
  if (piece.shape === "circle" || piece.shape === "oval") {
    shapeEl = <ellipse cx={cx} cy={cy} rx={piece.w / 2} ry={piece.h / 2} {...shared} />;
  } else if (piece.shape === "triangle") {
    const points = `${cx},${piece.y} ${piece.x + piece.w},${piece.y + piece.h} ${piece.x},${piece.y + piece.h}`;
    shapeEl = <polygon points={points} {...shared} />;
  } else {
    shapeEl = (
      <rect x={piece.x} y={piece.y} width={piece.w} height={piece.h} rx={huntCornerRadius(piece)} {...shared} />
    );
  }

  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key !== "Enter" && event.key !== " ") return;
    event.preventDefault();
    onTap();
  };
  // Small pieces keep their look but get a round tap target at least MIN_TARGET across.
  const small = Math.min(piece.w, piece.h) < MIN_TARGET;
  return (
    <g
      className={`sp-hunt-piece${wrong ? " sp-hunt-shake" : ""}`}
      role="button"
      tabIndex={0}
      aria-label={label}
      aria-pressed={found}
      onKeyDown={onKeyDown}
    >
      {shapeEl}
      {small ? (
        <circle cx={cx} cy={cy} r={MIN_TARGET / 2 + 1} fill="transparent" onClick={onTap} style={{ cursor: "pointer" }} data-hit-target />
      ) : null}
      {found ? (
        <g className="sp-hunt-pop" style={{ pointerEvents: "none" }}>
          <circle cx={cx} cy={cy} r={4.6} fill="#059669" />
          <path
            d={`M ${cx - 2.4} ${cy} L ${cx - 0.6} ${cy + 1.9} L ${cx + 2.6} ${cy - 2.2}`}
            fill="none"
            stroke="#ffffff"
            strokeWidth={1.3}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </g>
      ) : null}
    </g>
  );
}

// Level 1 · Week 3 — Shape Hunt. Find and tally every shape of each requested
// kind inside a picture built from shapes. The round advances as each shape's
// full count is found. In a weekly quiz (assessmentMode) the first wrong-shape
// tap is recorded as the answer. In lessons a wrong tap shakes and the child
// carries on, but the finished hunt is scored as a mistake, so accuracy is true.
// With askCount the count stays hidden and the child types how many at the end.
export function StarpathShapeHuntCard({
  task,
  onComplete,
  onWrong,
  assessmentMode = false,
}: {
  task: ShapeHuntTask;
  onComplete: () => void;
  onWrong?: (response?: string) => void;
  assessmentMode?: boolean;
}) {
  const scene = useMemo(() => getHuntScene(task.sceneId), [task.sceneId]);
  const [huntIndex, setHuntIndex] = useState(0);
  const [foundIds, setFoundIds] = useState<Set<string>>(() => new Set());
  const [wrongId, setWrongId] = useState<string | null>(null);
  const [celebrate, setCelebrate] = useState(false);
  const [counting, setCounting] = useState(false);
  const [firstWrongTap, setFirstWrongTap] = useState<string | null>(null);
  const doneRef = useRef(false);
  const hideCount = task.askCount === true;

  const currentHunt = task.hunts[huntIndex];
  const foundThisHunt = currentHunt
    ? scene.pieces.filter((piece) => piece.shape === currentHunt.shape && foundIds.has(piece.id)).length
    : 0;
  // Screen-reader names number each shape kind in picture order: "triangle 1", "triangle 2".
  const pieceLabels = useMemo(() => {
    const seen = new Map<StarpathShape, number>();
    return new Map(scene.pieces.map((piece) => {
      const n = (seen.get(piece.shape) ?? 0) + 1;
      seen.set(piece.shape, n);
      return [piece.id, `${piece.shape} ${n}`];
    }));
  }, [scene]);

  function finishHunt() {
    doneRef.current = true;
    if (hideCount) {
      setCounting(true);
      return;
    }
    setCelebrate(true);
    setTimeout(() => (firstWrongTap ? onWrong?.(firstWrongTap) : onComplete()), 1100);
  }

  function submitCount(typed: string) {
    if (!currentHunt || celebrate) return;
    if (Number(typed) !== currentHunt.count) {
      onWrong?.(typed);
      return;
    }
    setCelebrate(true);
    setTimeout(() => (firstWrongTap ? onWrong?.(firstWrongTap) : onComplete()), 1100);
  }

  function tapPiece(piece: ShapeHuntPiece) {
    if (doneRef.current || !currentHunt) return;
    if (foundIds.has(piece.id)) return;
    if (piece.shape !== currentHunt.shape) {
      const wrongTap = `${piece.shape} tapped for ${currentHunt.shape}`;
      if (assessmentMode) {
        doneRef.current = true;
        onWrong?.(wrongTap);
        return;
      }
      setFirstWrongTap((value) => value ?? wrongTap);
      setWrongId(piece.id);
      setTimeout(() => setWrongId((value) => (value === piece.id ? null : value)), 420);
      return;
    }
    const nextFound = new Set(foundIds).add(piece.id);
    setFoundIds(nextFound);
    const nowCount = scene.pieces.filter((p) => p.shape === currentHunt.shape && nextFound.has(p.id)).length;
    if (nowCount >= currentHunt.count) {
      if (huntIndex + 1 >= task.hunts.length) finishHunt();
      else setTimeout(() => setHuntIndex((value) => value + 1), 420);
    }
  }

  return (
    <div>
      <TaskHeading prompt={task.prompt} speech={task.speakText} />

      {currentHunt ? (
        <div className="mx-auto mb-4 flex max-w-md items-center justify-between gap-3 rounded-2xl border-2 border-cyan-300 bg-cyan-50 px-4 py-3">
          <div className="flex items-center gap-2">
            <span className="flex h-11 w-11 items-center justify-center rounded-xl border-2 border-violet-200 bg-white">
              <ShapeVisual shape={currentHunt.shape} colour={SHAPE_ICON_COLOUR[currentHunt.shape]} className="h-8 w-8" />
            </span>
            <span className="text-base font-black text-indigo-950 sm:text-lg">
              Find all the {SHAPE_PLURAL[currentHunt.shape]}
            </span>
          </div>
          <div className="flex items-center gap-2">
            {hideCount ? (
              <span className="text-sm font-black text-violet-700">Count as you go</span>
            ) : (
              <span className="rounded-full bg-violet-700 px-3 py-1 text-sm font-black tabular-nums text-white">
                {foundThisHunt} / {currentHunt.count}
              </span>
            )}
            <ReadAloudBtn text={`Find all the ${SHAPE_PLURAL[currentHunt.shape]}.`} size="md" label="Read" className="shrink-0" />
          </div>
        </div>
      ) : null}

      {/* The typed count sits beside the picture on wide screens, so an iPad never scrolls to it. */}
      <div className="mx-auto flex flex-col items-center justify-center gap-4 sm:flex-row">
        <div className="relative w-full max-w-sm xl:max-w-[444px]">
          <div className="overflow-hidden rounded-2xl border-2 border-violet-200 bg-gradient-to-b from-sky-50 to-violet-50 p-3 shadow-inner">
            <svg
              viewBox={`0 0 ${HUNT_VIEWBOX.w} ${HUNT_VIEWBOX.h}`}
              className="mx-auto h-auto w-full max-w-[300px] xl:max-w-[420px]"
              role="group"
              aria-label={`Find the shapes in the ${scene.label.toLowerCase()}`}
            >
              {scene.pieces.map((piece) => (
                <HuntPiece
                  key={piece.id}
                  piece={piece}
                  label={pieceLabels.get(piece.id)!}
                  found={foundIds.has(piece.id)}
                  wrong={wrongId === piece.id}
                  onTap={() => tapPiece(piece)}
                />
              ))}
            </svg>
          </div>
          {celebrate ? (
            <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
              <div className="sp-hunt-pop flex flex-col items-center gap-1 rounded-2xl bg-white/90 px-5 py-3 text-center shadow-xl">
                <span className="flex h-12 w-12 items-center justify-center rounded-full bg-emerald-400 text-white">
                  <Check className="h-7 w-7" strokeWidth={3} />
                </span>
                <span className="text-lg font-black text-indigo-950">
                  {hideCount ? `Yes, ${currentHunt?.count} ${currentHunt ? SHAPE_PLURAL[currentHunt.shape] : ""}!` : "Every shape found!"}
                </span>
                {firstWrongTap ? <span className="text-sm font-bold text-slate-600">One tap was a different shape. Check the shape first.</span> : null}
              </div>
            </div>
          ) : null}
        </div>
        {counting && currentHunt ? (
          <div className="w-full max-w-xs">
            <SlimTypedAnswer
              tone="starpath"
              label={`How many ${SHAPE_PLURAL[currentHunt.shape]} did you find?`}
              units={[""]}
              ready={!celebrate}
              waitingNote=""
              onSubmit={([typed]) => submitCount(typed ?? "")}
            />
          </div>
        ) : null}
      </div>

      {/* Progress dots for the shape families in this picture; a counting hunt keeps its count hidden. */}
      {hideCount ? null : <div className="mx-auto mt-4 flex max-w-md items-center justify-center gap-2">
        {task.hunts.map((hunt, index) => (
          <span
            key={hunt.shape}
            className={[
              "flex items-center gap-1 rounded-full border-2 px-2.5 py-1 text-xs font-black",
              index < huntIndex || (celebrate && index === huntIndex)
                ? "border-emerald-300 bg-emerald-50 text-emerald-700"
                : index === huntIndex
                  ? "border-violet-300 bg-violet-50 text-violet-700"
                  : "border-slate-200 bg-white text-slate-400",
            ].join(" ")}
          >
            <ShapeVisual shape={hunt.shape} colour={SHAPE_ICON_COLOUR[hunt.shape]} className="h-4 w-4" />
            {hunt.count}
          </span>
        ))}
      </div>}
      {HUNT_STYLE}
    </div>
  );
}
