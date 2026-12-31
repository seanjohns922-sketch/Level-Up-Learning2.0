"use client";

import {
  useRef,
  useState,
  type CSSProperties,
  type PointerEvent as ReactPointerEvent,
} from "react";
import DragPiece from "@/components/drag/DragPiece";
import OptionReadAloudButton from "@/components/OptionReadAloudButton";
import type { PracticeTask } from "@/data/activities/year1/practice-task";
import {
  buildPlan,
  getBuildObject,
  swappedPiece,
  type StarpathBuildPiece,
  type StarpathBuildSwap,
} from "@/data/activities/starpath/ground/shape-builds";
import { ShapeVisual, TaskHeading } from "@/components/starpath/StarpathShapeTaskCard";

type FinishPictureTask = Extract<PracticeTask, { kind: "starpathFinishPicture" }>;
type ShapeBuilderTask = Extract<PracticeTask, { kind: "starpathShapeBuilder" }>;
type BuildShapeIdentifyTask = Extract<PracticeTask, { kind: "starpathBuildShapeIdentify" }>;
type BuildMatchTask = Extract<PracticeTask, { kind: "starpathBuildMatch" }>;
type SpaceMuseumTask = Extract<PracticeTask, { kind: "starpathSpaceMuseum" }>;

function PieceShape({ piece, muted = false }: { piece: StarpathBuildPiece; muted?: boolean }) {
  const common = {
    fill: muted ? "#dbeafe" : piece.colour,
    stroke: muted ? "#94a3b8" : "#312e81",
    strokeWidth: 2,
    strokeLinejoin: "round" as const,
    opacity: muted ? 0.38 : 1,
  };
  const transform = `rotate(${piece.rotation ?? 0} ${piece.x} ${piece.y})`;

  if (piece.shape === "circle") {
    return <ellipse cx={piece.x} cy={piece.y} rx={piece.width / 2} ry={piece.height / 2} transform={transform} {...common} />;
  }
  if (piece.shape === "triangle") {
    const points = `${piece.x},${piece.y - piece.height / 2} ${piece.x + piece.width / 2},${piece.y + piece.height / 2} ${piece.x - piece.width / 2},${piece.y + piece.height / 2}`;
    return <polygon points={points} transform={transform} {...common} />;
  }
  return (
    <rect
      x={piece.x - piece.width / 2}
      y={piece.y - piece.height / 2}
      width={piece.width}
      height={piece.height}
      rx={piece.shape === "square" ? 3 : 2}
      transform={transform}
      {...common}
    />
  );
}

export function BuildObjectVisual({
  objectId,
  visiblePieceIds,
  ghostPieceIds = [],
  swap = null,
  label,
  piecesOnly = false,
  className = "h-40 w-40",
}: {
  objectId: string;
  visiblePieceIds?: readonly string[];
  ghostPieceIds?: readonly string[];
  /** Draws one piece as another shape (a near miss), without that piece's details. */
  swap?: StarpathBuildSwap | null;
  /** Read by screen readers instead of the object's name, when the name would give the answer away. */
  label?: string;
  /** Pieces only, no details, so the picture shows exactly the shapes a shape plan counts. */
  piecesOnly?: boolean;
  className?: string;
}) {
  const object = getBuildObject(objectId);
  const visible = visiblePieceIds ? new Set(visiblePieceIds) : null;
  const ghosts = new Set(ghostPieceIds);

  return (
    <svg viewBox="0 0 64 64" className={className} role="img" aria-label={label ?? object.label}>
      {object.pieces.map((item) => {
        if (ghosts.has(item.id)) return <PieceShape key={item.id} piece={item} muted />;
        if (visible && !visible.has(item.id)) return null;
        return <PieceShape key={item.id} piece={swap?.pieceId === item.id ? swappedPiece(item, swap.shape) : item} />;
      })}
      {piecesOnly ? null : object.details?.map((item) => {
        if (swap?.pieceId === item.parentPieceId) return null;
        const parentIsGhost = ghosts.has(item.parentPieceId);
        const parentIsVisible = !visible || visible.has(item.parentPieceId);
        if (!parentIsGhost && !parentIsVisible) return null;
        return <PieceShape key={item.id} piece={item} muted={parentIsGhost} />;
      })}
    </svg>
  );
}

function ShapeChoice({
  shape,
  colour,
  label,
  disabled = false,
  onClick,
  onPointerDown,
  onPointerMove,
  onPointerUp,
  style,
}: {
  shape: FinishPictureTask["options"][number]["shape"];
  colour: string;
  label: string;
  disabled?: boolean;
  onClick: () => void;
  onPointerDown?: (event: ReactPointerEvent<HTMLButtonElement>) => void;
  onPointerMove?: (event: ReactPointerEvent<HTMLButtonElement>) => void;
  onPointerUp?: (event: ReactPointerEvent<HTMLButtonElement>) => void;
  style?: CSSProperties;
}) {
  return (
    <button
      type="button"
      disabled={disabled}
      aria-label={label}
      onClick={onClick}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      style={style}
      className="relative flex min-h-32 touch-none items-center justify-center rounded-xl border-2 border-violet-200 bg-white p-3 shadow-sm transition hover:border-cyan-400 hover:shadow-md active:scale-[0.98] disabled:opacity-40"
    >
      <OptionReadAloudButton text={label} className="absolute right-2 top-2" />
      <ShapeVisual shape={shape} colour={colour} className="h-20 w-20" />
    </button>
  );
}

export function StarpathFinishPictureCard({
  task,
  onCorrect,
  onWrong,
}: {
  task: FinishPictureTask;
  onCorrect: (response?: string) => void;
  onWrong: (response?: string) => void;
}) {
  const dragStart = useRef<{ x: number; y: number } | null>(null);
  const suppressClick = useRef(false);
  const [draggedOption, setDraggedOption] = useState<string | null>(null);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const object = getBuildObject(task.objectId);
  const visibleIds = object.pieces.filter((item) => item.id !== task.missingPieceId).map((item) => item.id);

  function choose(optionId: string) {
    if (optionId === task.correctOptionId) onCorrect(optionId);
    else onWrong(optionId);
  }

  function finishDrag(event: ReactPointerEvent<HTMLButtonElement>, optionId: string) {
    const moved = dragStart.current
      ? Math.hypot(event.clientX - dragStart.current.x, event.clientY - dragStart.current.y) > 8
      : false;
    const drop = document.elementFromPoint(event.clientX, event.clientY)?.closest("[data-build-drop]");
    dragStart.current = null;
    setDraggedOption(null);
    setOffset({ x: 0, y: 0 });
    if (moved) suppressClick.current = true;
    if (moved && drop) {
      choose(optionId);
    }
  }

  return (
    <div>
      <TaskHeading prompt={task.prompt} speech={task.speakText} />
      <div
        data-build-drop
        className="mx-auto mb-5 flex min-h-56 max-w-xl flex-col items-center justify-center rounded-xl border-2 border-dashed border-cyan-400 bg-cyan-50/70 p-4"
      >
        <BuildObjectVisual
          objectId={task.objectId}
          visiblePieceIds={visibleIds}
          ghostPieceIds={[task.missingPieceId]}
          className="h-44 w-44 sm:h-52 sm:w-52"
        />
        <div className="mt-2 text-sm font-black text-cyan-900">Drag or tap the missing shape</div>
      </div>
      <div className="mx-auto grid max-w-2xl grid-cols-3 gap-3">
        {task.options.map((option) => (
          <ShapeChoice
            key={option.id}
            shape={option.shape}
            colour={option.colour}
            label={option.shape}
            onClick={() => {
              if (suppressClick.current) {
                suppressClick.current = false;
                return;
              }
              choose(option.id);
            }}
            onPointerDown={(event) => {
              dragStart.current = { x: event.clientX, y: event.clientY };
              setDraggedOption(option.id);
              event.currentTarget.setPointerCapture(event.pointerId);
            }}
            onPointerMove={(event) => {
              if (!dragStart.current || draggedOption !== option.id) return;
              setOffset({ x: event.clientX - dragStart.current.x, y: event.clientY - dragStart.current.y });
            }}
            onPointerUp={(event) => finishDrag(event, option.id)}
            style={draggedOption === option.id ? { transform: `translate(${offset.x}px, ${offset.y}px)`, zIndex: 20 } : undefined}
          />
        ))}
      </div>
    </div>
  );
}

/**
 * Pieces are dragged into "Your build", or tapped (or pressed with Enter or Space) to place them.
 * A piece fills the next empty space of its shape, so two squares are interchangeable. A piece the
 * build has no space for (a decoy) shakes and opens the wrong-answer sheet; free builds have none.
 */
export function StarpathShapeBuilderCard({
  task,
  onCorrect,
  onWrong,
}: {
  task: ShapeBuilderTask;
  onCorrect: (response?: string) => void;
  onWrong: (response?: string) => void;
}) {
  const [placed, setPlaced] = useState<string[]>([]);
  const [usedOptions, setUsedOptions] = useState<string[]>([]);
  const [wrongId, setWrongId] = useState<string | null>(null);
  const doneRef = useRef(false);
  const object = getBuildObject(task.objectId);
  const placedSet = new Set(placed);
  const remaining = task.requiredPieceIds.filter((pieceId) => !placedSet.has(pieceId));
  const completeAt = task.mode === "free" ? task.minimumPieces : task.requiredPieceIds.length;

  function choose(option: ShapeBuilderTask["options"][number]) {
    if (doneRef.current || usedOptions.includes(option.id)) return;
    const pieceId = option.pieceId && !placedSet.has(option.pieceId)
      ? option.pieceId
      : remaining.find((id) => object.pieces.find((item) => item.id === id)?.shape === option.shape);
    if (!pieceId) {
      if (task.mode === "free") return;
      doneRef.current = true;
      setWrongId(option.id);
      onWrong(option.shape);
      return;
    }
    const next = [...placed, pieceId];
    setPlaced(next);
    setUsedOptions([...usedOptions, option.id]);
    if (next.length >= completeAt) {
      doneRef.current = true;
      window.setTimeout(onCorrect, 260);
    }
  }

  const instruction =
    task.mode === "free"
      ? `Choose any ${task.minimumPieces} pieces to create your ${object.label.toLowerCase()}.`
      : remaining.length
        ? `${remaining.length} piece${remaining.length === 1 ? "" : "s"} left to place`
        : "Build complete";

  return (
    <div>
      <TaskHeading prompt={task.prompt} speech={task.speakText} />
      <div className="mx-auto mb-5 grid max-w-4xl gap-4 sm:grid-cols-[1fr_1fr]">
        {task.mode === "copy" ? (
          <div className="flex min-h-56 flex-col items-center justify-center rounded-xl border border-violet-200 bg-white p-4">
            <div className="text-xs font-black uppercase tracking-[0.16em] text-violet-700">Copy Geospin&apos;s picture</div>
            <BuildObjectVisual objectId={task.objectId} className="h-44 w-44" />
          </div>
        ) : null}
        <div
          data-drop-target="your-build"
          className={`flex min-h-56 flex-col items-center justify-center rounded-xl border-2 border-cyan-300 bg-cyan-50/70 p-4 transition data-[drag-over]:border-yellow-300 data-[drag-over]:bg-yellow-50 ${task.mode === "copy" ? "" : "sm:col-span-2"}`}
        >
          <div className="text-xs font-black uppercase tracking-[0.16em] text-cyan-800">Your build</div>
          <BuildObjectVisual
            objectId={task.objectId}
            visiblePieceIds={placed}
            ghostPieceIds={task.mode === "free" ? [] : remaining}
            className="h-44 w-44"
          />
          <div className="text-sm font-bold text-cyan-950">{instruction}</div>
        </div>
      </div>
      <div className="mx-auto grid max-w-3xl grid-cols-2 gap-3 sm:grid-cols-4">
        {task.options.map((option) => (
          <div key={option.id} className="relative">
            <DragPiece
              label={`Place ${option.shape}`}
              disabled={usedOptions.includes(option.id)}
              accepts={(target) => target === "your-build"}
              onPlace={() => choose(option)}
              className={`flex min-h-32 w-full items-center justify-center rounded-xl border-2 bg-white p-3 shadow-sm transition hover:border-cyan-400 hover:shadow-md disabled:opacity-40 ${wrongId === option.id ? "sp-build-shake border-rose-400 bg-rose-50" : "border-violet-200"}`}
            >
              <ShapeVisual shape={option.shape} colour={option.colour} className="h-20 w-20" />
            </DragPiece>
            <OptionReadAloudButton text={option.shape} className="absolute right-2 top-2" />
          </div>
        ))}
      </div>
      <p className="mt-3 text-center text-sm font-semibold text-slate-600">Drag each shape into your build, or tap it.</p>
      <style>{`
        @keyframes sp-build-shake { 0%,100%{transform:translateX(0)} 25%{transform:translateX(-5px)} 75%{transform:translateX(5px)} }
        .sp-build-shake { animation: sp-build-shake 0.42s ease-in-out; }
        @media (prefers-reduced-motion: reduce) { .sp-build-shake { animation: none; } }
      `}</style>
    </div>
  );
}

export function StarpathBuildShapeIdentifyCard({
  task,
  onCorrect,
  onWrong,
}: {
  task: BuildShapeIdentifyTask;
  onCorrect: (response?: string) => void;
  onWrong: (response?: string) => void;
}) {
  const [selected, setSelected] = useState<string[]>([]);

  function choose(shape: BuildShapeIdentifyTask["options"][number]) {
    if (!task.targetShapes.includes(shape)) {
      onWrong(shape);
      return;
    }
    if (selected.includes(shape)) return;
    const next = [...selected, shape];
    setSelected(next);
    if (task.targetShapes.every((targetShape) => next.includes(targetShape))) window.setTimeout(onCorrect, 220);
  }

  return (
    <div>
      <TaskHeading prompt={task.prompt} speech={task.speakText} />
      <div className="mx-auto mb-5 flex max-w-xl items-center justify-center rounded-xl border-2 border-violet-200 bg-white p-4">
        <BuildObjectVisual objectId={task.objectId} className="h-52 w-52" />
      </div>
      <div className="mx-auto grid max-w-3xl grid-cols-2 gap-3 sm:grid-cols-4">
        {task.options.map((shape, index) => (
          <ShapeChoice
            key={shape}
            shape={shape}
            colour={["#67e8f9", "#fde047", "#86efac", "#f9a8d4"][index]!}
            label={shape}
            disabled={selected.includes(shape)}
            onClick={() => choose(shape)}
          />
        ))}
      </div>
    </div>
  );
}

function ObjectOptions({
  options,
  correctOptionId,
  onCorrect,
  onWrong,
}: {
  options: Array<{ id: string; objectId: string }>;
  correctOptionId: string;
  onCorrect: (response?: string) => void;
  onWrong: (response?: string) => void;
}) {
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
      {options.map((option) => {
        const object = getBuildObject(option.objectId);
        return (
          <button
            key={option.id}
            type="button"
            onClick={() => option.id === correctOptionId ? onCorrect(String(option.id)) : onWrong(String(option.id))}
            className="relative flex min-h-56 flex-col items-center justify-center rounded-xl border-2 border-violet-200 bg-white p-4 shadow-sm transition hover:-translate-y-1 hover:border-cyan-400 hover:shadow-lg active:scale-[0.98]"
          >
            <OptionReadAloudButton text={object.label} className="absolute right-3 top-3" />
            <BuildObjectVisual objectId={option.objectId} className="h-40 w-40" />
            <span className="mt-2 text-lg font-black text-indigo-950">{object.label}</span>
          </button>
        );
      })}
    </div>
  );
}

/** Geospin's shape plan: every piece the build uses, grouped by shape, in one plain colour so only shape counts. */
function ShapePlan({ objectId }: { objectId: string }) {
  return (
    <div className="mx-auto mb-5 flex max-w-3xl flex-col items-center rounded-xl border-2 border-dashed border-cyan-300 bg-cyan-50 p-3" data-shape-plan>
      <span className="text-xs font-black uppercase tracking-[0.16em] text-cyan-800">Geospin&apos;s shape plan</span>
      <div className="mt-2 flex flex-wrap items-end justify-center gap-4">
        {buildPlan(objectId).map(({ shape, count }) => (
          <div key={shape} className="flex items-end gap-1 rounded-lg bg-white px-2 py-1 shadow-sm" aria-label={`${count} ${shape}${count === 1 ? "" : "s"}`}>
            {Array.from({ length: count }, (_, index) => <ShapeVisual key={index} shape={shape} colour="#c4b5fd" className="h-10 w-10" />)}
          </div>
        ))}
      </div>
    </div>
  );
}

export function StarpathBuildMatchCard({
  task,
  onCorrect,
  onWrong,
}: {
  task: BuildMatchTask;
  onCorrect: (response?: string) => void;
  onWrong: (response?: string) => void;
}) {
  return (
    <div>
      <TaskHeading prompt={task.prompt} speech={task.speakText} />
      <ShapePlan objectId={task.objectId} />
      <div className="grid grid-cols-3 gap-4">
        {task.options.map((option, index) => (
          <button
            key={option.id}
            type="button"
            aria-label={`Build ${index + 1}`}
            onClick={() => option.id === task.correctOptionId ? onCorrect(String(option.id)) : onWrong(String(option.id))}
            className="flex min-h-48 items-center justify-center rounded-xl border-2 border-violet-200 bg-white p-4 shadow-sm transition hover:-translate-y-1 hover:border-cyan-400 hover:shadow-lg active:scale-[0.98]"
          >
            <BuildObjectVisual objectId={option.objectId} swap={option.swap} label={`Build ${index + 1}`} piecesOnly className="h-36 w-36 sm:h-40 sm:w-40" />
          </button>
        ))}
      </div>
    </div>
  );
}

export function StarpathSpaceMuseumCard({
  task,
  onCorrect,
  onWrong,
}: {
  task: SpaceMuseumTask;
  onCorrect: (response?: string) => void;
  onWrong: (response?: string) => void;
}) {
  return (
    <div>
      <TaskHeading prompt={task.prompt} speech={task.speakText} />
      <ObjectOptions options={task.options} correctOptionId={task.correctOptionId} onCorrect={onCorrect} onWrong={onWrong} />
    </div>
  );
}
