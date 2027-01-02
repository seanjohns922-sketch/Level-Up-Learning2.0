"use client";

import { useState } from "react";
import ReadAloudBtn from "@/components/ReadAloudBtn";
import OptionReadAloudButton from "@/components/OptionReadAloudButton";
import { boundaryEdges, cellKey, type Side } from "@/data/activities/year3Measurelands/perimeterShapes";
import { MeasureTypedNumber } from "@/components/measurelands/MeasureTypedNumber";
import { DragRectangle } from "@/components/measurelands/DragRectangle";
import { useLessonLevel } from "@/lib/level1-look";
import { useQuizPicks } from "@/lib/quiz-picks";
import { MEASURELANDS_L4_HANDS_ON_LEVEL, areaTypedTask, dragRectangleTask, rectangleArea, rectangleRoom, rowColTypedTask } from "@/lib/measurelands-level4-6-hands-on";
import type { PracticeTask } from "@/data/activities/year1/practice-task";
import { AREA_FILL_WORDS, areaShapePerimeter, areaSplitWords, orderSoFarWords } from "@/lib/practice-task-answer";
import { OrderUndo } from "@/components/drag/OrderUndo";

type AreaTask = Extract<PracticeTask, { kind: "area" }>;
const U = 44;
const PAD = 14;
const TILE = "#7c3aed";
const TILE_BG = "rgba(124,58,237,0.28)";

/** Choose a render width that keeps a tall/thin rectangle from getting too tall. */
function fitSize(gridW: number, gridH: number, maxW = 210, maxHpx = 300): number {
  return Math.min(maxW, Math.round(gridW * (maxHpx / gridH)) + 2 * PAD);
}

type GridShape = { gridW: number; gridH: number };
/**
 * Display widths for two shapes drawn side by side with the same tile size (ML5-17), so "same area"
 * gardens look the same size tile for tile: each shape's own fit, scaled down to the smaller tile.
 */
function sharedTileSizes(a: GridShape, b: GridShape, maxHpx?: number): [number, number] {
  const width = (s: GridShape) => s.gridW * U + PAD * 2;
  const scale = Math.min(fitSize(a.gridW, a.gridH, undefined, maxHpx) / width(a), fitSize(b.gridW, b.gridH, undefined, maxHpx) / width(b));
  return [Math.round(scale * width(a)), Math.round(scale * width(b))];
}

/**
 * Display widths for a row of shapes drawn at one tile size (ML4-08), so a shape with more squares never
 * looks smaller: each shape's own fit in a [maxW] x [maxH] box, scaled down to the smallest tile.
 */
function commonTileSizes(shapes: GridShape[], maxW: number, maxH: number): number[] {
  const width = (s: GridShape) => s.gridW * U + PAD * 2;
  const scale = Math.min(...shapes.map((s) => fitSize(s.gridW, s.gridH, maxW, maxH) / width(s)));
  return shapes.map((s) => Math.round(scale * width(s)));
}

function Shell({ badge, prompt, speakText, children }: { badge: string; prompt: string; speakText?: string; children: React.ReactNode }) {
  return (
    <div className="measurelands-shell space-y-4">
      <div className="measurelands-prompt-card rounded-[30px] border px-5 py-5 shadow-[0_14px_42px_rgba(76,29,149,0.1)]" style={{ borderColor: "rgba(214,184,108,0.38)", background: "linear-gradient(145deg, rgba(255,248,232,0.98) 0%, rgba(250,243,228,0.98) 52%, rgba(244,232,205,0.96) 100%)" }}>
        <div className="mb-3 inline-flex items-center gap-2 rounded-full px-3 py-1 text-[11px] font-black uppercase tracking-[0.18em]" style={{ background: "rgba(91,33,182,0.08)", border: "1px solid rgba(167,139,250,0.34)", color: "#5b21b6" }}>{badge}</div>
        <div className="flex items-start gap-3">
          <div className="measurelands-prompt-text flex-1 text-2xl font-black leading-tight text-[#2c1c07] sm:text-3xl">{prompt}</div>
          <ReadAloudBtn text={speakText ?? prompt} size="md" className="shrink-0" />
        </div>
      </div>
      {children}
    </div>
  );
}

function edgeLine(c: number, r: number, side: Side): [number, number, number, number] {
  const x = PAD + c * U, y = PAD + r * U;
  if (side === "top") return [x, y, x + U, y];
  if (side === "right") return [x + U, y, x + U, y + U];
  if (side === "bottom") return [x, y + U, x + U, y + U];
  return [x, y, x, y + U];
}

/** Renders a set of cells; `filled` cells show a tile, others show an empty slot.
 *  If onTap given, cells are tappable. `outline` draws the shape boundary. */
export function Tiles({ cells, halves = [], gridW, gridH, filled, onTap, outline, glow, size, maxHeight }: { cells: Array<[number, number]>; halves?: Array<[number, number]>; gridW: number; gridH: number; filled: Set<string>; onTap?: (k: string) => void; outline?: boolean; glow?: boolean; size?: number; maxHeight?: number }) {
  const w = gridW * U + PAD * 2, h = gridH * U + PAD * 2;
  const maxWidth = size ?? Math.min(w, 400);
  return (
    <div className="mx-auto" style={{ maxWidth: maxHeight ? Math.min(maxWidth, Math.floor((w * maxHeight) / h)) : maxWidth }}>
      <svg viewBox={`0 0 ${w} ${h}`} width="100%" role={onTap ? "group" : "img"} aria-label="A shape made of square units">
        <style>{"@keyframes mlGlow{0%,100%{opacity:0.55}50%{opacity:1}}"}</style>
        {cells.map(([c, r]) => {
          const k = cellKey(c, r);
          const on = filled.has(k);
          return (
            <g key={k} onClick={onTap ? () => onTap(k) : undefined} style={{ cursor: onTap ? "pointer" : "default" }}
              {...(onTap ? { role: "button", tabIndex: 0, "aria-label": `Square ${c + 1} across, ${r + 1} down${on ? ", covered" : ""}`, className: "outline-none focus-visible:[&>rect:first-child]:stroke-[#f59e0b]", onKeyDown: (event: React.KeyboardEvent) => { if (event.key === "Enter" || event.key === " ") { event.preventDefault(); onTap(k); } } } : {})}>
              <rect x={PAD + c * U} y={PAD + r * U} width={U} height={U} rx={5} fill={on ? TILE_BG : "rgba(255,255,255,0.7)"} stroke={on ? TILE : "rgba(124,58,237,0.35)"} strokeWidth={on ? 2 : 1.4} strokeDasharray={on ? undefined : "4 4"} />
              {on ? <rect x={PAD + c * U + 5} y={PAD + r * U + 5} width={U - 10} height={U - 10} rx={4} fill={TILE} opacity={0.55} /> : null}
            </g>
          );
        })}
        {/* Half squares (Level 4 part units): the lower-left half of the cell, cut corner to corner, with the empty half dashed. */}
        {halves.map(([c, r]) => {
          const x = PAD + c * U, y = PAD + r * U;
          return (
            <g key={`half-${c}-${r}`} data-half-square>
              <rect x={x} y={y} width={U} height={U} rx={5} fill="rgba(255,255,255,0.7)" stroke="rgba(124,58,237,0.35)" strokeWidth={1.4} strokeDasharray="4 4" />
              <polygon points={`${x},${y} ${x},${y + U} ${x + U},${y + U}`} fill={TILE_BG} stroke={TILE} strokeWidth={2} strokeLinejoin="round" />
              <polygon points={`${x + 5},${y + 12} ${x + 5},${y + U - 5} ${x + U - 12},${y + U - 5}`} fill={TILE} opacity={0.55} />
            </g>
          );
        })}
        {glow ? (
          <g style={{ filter: "drop-shadow(0 0 3px rgba(245,158,11,0.85))" }}>
            {boundaryEdges(cells).map(([c, r, s], i) => { const [x1, y1, x2, y2] = edgeLine(c, r, s); return <line key={`gl${i}`} x1={x1} y1={y1} x2={x2} y2={y2} stroke="#f59e0b" strokeWidth={6} strokeLinecap="round" style={{ animation: "mlGlow 1.2s ease infinite" }} />; })}
          </g>
        ) : outline ? boundaryEdges(cells).map(([c, r, s], i) => { const [x1, y1, x2, y2] = edgeLine(c, r, s); return <line key={i} x1={x1} y1={y1} x2={x2} y2={y2} stroke="#5b21b6" strokeWidth={4} strokeLinecap="round" />; }) : null}
      </svg>
    </div>
  );
}

/** Free gridW×gridH tap grid for buildArea (any cell can hold a tile). */
function BuildGrid({ gridW, gridH, filled, onTap }: { gridW: number; gridH: number; filled: Set<string>; onTap: (k: string) => void }) {
  const cells: Array<[number, number]> = [];
  for (let r = 0; r < gridH; r++) for (let c = 0; c < gridW; c++) cells.push([c, r]);
  return <Tiles cells={cells} gridW={gridW} gridH={gridH} filled={filled} onTap={onTap} />;
}

function CoverScene({ task, onCorrect }: { task: AreaTask; onCorrect: () => void }) {
  const cells = task.cells ?? [];
  const [filled, setFilled] = useState<Set<string>>(new Set());
  const done = filled.size >= cells.length;
  const tap = (k: string) => { if (filled.has(k)) return; const n = new Set(filled); n.add(k); setFilled(n); if (n.size >= cells.length) onCorrect(); };
  return (
    <Shell badge={task.badgeLabel ?? "Cover the Shape"} prompt={task.prompt} speakText={task.speakText ?? task.prompt}>
      <div className="rounded-[26px] border border-[rgba(214,184,108,0.4)] bg-[rgba(255,252,245,0.96)] p-3">
        <Tiles cells={cells} gridW={task.gridW ?? 4} gridH={task.gridH ?? 3} filled={filled} onTap={done ? undefined : tap} outline />
        <p className={`mt-2 text-center text-sm font-black ${done ? "text-[#16a34a]" : "text-[#a98b52]"}`}>{done ? "🎉 Fully covered — that's the area!" : `Tap to place a tile in every square — ${filled.size}/${cells.length}`}</p>
      </div>
    </Shell>
  );
}

function BuildAreaScene({ task, onCorrect, onWrong }: { task: AreaTask; onCorrect: () => void; onWrong: (answer?: string) => void }) {
  const target = task.targetSquares ?? 6;
  const [filled, setFilled] = useState<Set<string>>(new Set());
  const tap = (k: string) => {
    const n = new Set(filled);
    if (n.has(k)) n.delete(k); else n.add(k);
    setFilled(n);
    if (n.size === target) onCorrect();
    else if (n.size > target) onWrong();
  };
  return (
    <Shell badge={task.badgeLabel ?? "Build the Area"} prompt={task.prompt} speakText={task.speakText ?? task.prompt}>
      <div className="rounded-[26px] border border-[rgba(214,184,108,0.4)] bg-[rgba(255,252,245,0.96)] p-3">
        <BuildGrid gridW={task.gridW ?? 5} gridH={task.gridH ?? 4} filled={filled} onTap={tap} />
        <p className={`mt-2 text-center text-sm font-black ${filled.size === target ? "text-[#16a34a]" : filled.size > target ? "text-[#C0564E]" : "text-[#a98b52]"}`}>{filled.size === target ? "🎉 That's the area!" : filled.size > target ? "Too many — remove one" : `Place ${target} square units — ${filled.size}/${target}`}</p>
      </div>
    </Shell>
  );
}

function areaUnitLabel(task: AreaTask): string {
  return task.areaUnit ?? "square units";
}
function areaUnitSpoken(task: AreaTask): string {
  return task.areaUnit === "cm²" ? "square centimetres" : task.areaUnit === "m²" ? "square metres" : "square units";
}

/** [testMode]: a pre-test or post-test, which keeps its layout as it is. */
function CountScene({ task, onCorrect, onWrong, testMode = false }: { task: AreaTask; onCorrect: () => void; onWrong: (answer?: string) => void; testMode?: boolean }) {
  const level = useLessonLevel();
  const typedAnswer = areaTypedTask(level, task);
  const cells = task.cells ?? [];
  const unit = areaUnitLabel(task);
  const spoken = areaUnitSpoken(task);
  // Level 4 lessons and weekly quizzes: a tall, narrow shape (2x6, 3x5) is drawn no taller than 280 px, so the
  // answer message and Next Question stay on an iPad's landscape screen.
  const gridMaxHeight = level === 4 && !testMode ? 280 : undefined;
  const grid = (
    <div className="rounded-[26px] border border-[rgba(214,184,108,0.4)] bg-[rgba(255,252,245,0.96)] p-3">
      <Tiles cells={cells} halves={task.halfCells} gridW={task.gridW ?? 4} gridH={task.gridH ?? 3} filled={new Set(cells.map(([c, r]) => cellKey(c, r)))} outline size={330} maxHeight={gridMaxHeight} />
      {task.halfCells?.length ? <p className="mt-2 text-center text-sm font-black text-[#7c5a20]">Two half squares make one whole square.</p> : null}
    </div>
  );
  const answer = typedAnswer ? (
    <MeasureTypedNumber label={task.halfCells?.length ? "What is the area?" : "How many squares?"} unit={areaUnitLabel(task)} answer={task.correctNumber!} halves={!!task.halfCells?.length} onCorrect={onCorrect} onWrong={onWrong} />
  ) : (
    <div className="grid grid-cols-3 gap-3">
      {(task.options ?? []).map((n) => (
        <button key={n} type="button" onClick={() => (n === task.correctNumber ? onCorrect() : onWrong())} className="relative flex min-h-[66px] items-center justify-center rounded-[22px] border-2 border-[rgba(214,184,108,0.55)] bg-[#fffaf0] text-xl font-black text-[#2c1c07] shadow-sm transition hover:-translate-y-0.5 active:scale-[0.98] sm:text-2xl">
          <span className="absolute right-1 top-1 z-10"><OptionReadAloudButton text={`${n} ${spoken}`} /></span>{n} {unit}
        </button>
      ))}
    </div>
  );
  return (
    <Shell badge={task.badgeLabel ?? "Count the Squares"} prompt={task.prompt} speakText={task.speakText ?? task.prompt}>
      {/* Typed (Levels 4-6 lessons and quizzes): the box sits beside the grid, so Check stays on an iPad screen (ML4-19). */}
      {typedAnswer && !testMode ? <div className="grid gap-4 md:grid-cols-[minmax(0,1fr)_280px] md:items-center">{grid}{answer}</div> : <>{grid}{answer}</>}
    </Shell>
  );
}


function CompareScene({ task, onCorrect, onWrong }: { task: AreaTask; onCorrect: () => void; onWrong: (answer?: string) => void }) {
  const cmp = task.compareShapes!;
  const metric = task.compareMode === "perimeter"
    ? areaShapePerimeter
    : (s: typeof cmp.a) => s.cells.length;
  const longer = metric(cmp.a) >= metric(cmp.b) ? cmp.a.label : cmp.b.label;
  const [sizeA, sizeB] = sharedTileSizes(cmp.a, cmp.b);
  const renderCard = ({ s }: { s: typeof cmp.a }) => (
    <button type="button" onClick={() => (s.label === longer ? onCorrect() : onWrong())} className="flex flex-col items-center gap-2 rounded-[24px] border-2 border-[rgba(214,184,108,0.55)] bg-[rgba(255,252,245,0.96)] p-3 transition hover:-translate-y-0.5 active:scale-[0.98]">
      <span className="text-2xl">{s.emoji}</span>
      <Tiles cells={s.cells} gridW={s.gridW} gridH={s.gridH} filled={new Set(s.cells.map(([c, r]) => cellKey(c, r)))} outline size={s === cmp.a ? sizeA : sizeB} />
      <span className="text-base font-black text-[#2c1c07]">{s.label}</span>
    </button>
  );
  return (
    <Shell badge={task.badgeLabel ?? "Which Has Greater Area?"} prompt={task.prompt} speakText={task.speakText ?? task.prompt}>
      <div className="grid grid-cols-2 gap-3">{renderCard({ s: cmp.a })}{renderCard({ s: cmp.b })}</div>
    </Shell>
  );
}

function OrderScene({ task, onCorrect, onWrong }: { task: AreaTask; onCorrect: () => void; onWrong: (response?: string) => void }) {
  const shapes = task.orderShapes ?? [];
  const [tapped, setTapped] = useState<string[]>([]);
  const [wrong, setWrong] = useState<string | null>(null);
  const remaining = shapes.filter((s) => !tapped.includes(s.label));
  const sizes = commonTileSizes(shapes, 220, 180);
  // A Level 4 weekly quiz takes the whole order as one answer (as the length order does): no tap is
  // marked, and the last tap records it.
  const quiz = useQuizPicks();
  const level = useLessonLevel();
  const quizOrder = quiz && level === MEASURELANDS_L4_HANDS_ON_LEVEL;
  const tap = (label: string) => {
    if (quizOrder) {
      if (tapped.includes(label)) return;
      const next = [...tapped, label];
      setTapped(next);
      if (next.length === shapes.length) {
        const target = [...shapes].sort((a, b) => a.cells.length - b.cells.length).map((shape) => shape.label);
        if (next.every((value, index) => value === target[index])) onCorrect();
        else onWrong(next.join(", "));
      }
      return;
    }
    const s = shapes.find((x) => x.label === label)!;
    const smallest = remaining.reduce((a, b) => (a.cells.length <= b.cells.length ? a : b));
    if (s.label === smallest.label) { const n = [...tapped, label]; setTapped(n); setWrong(null); if (n.length === shapes.length) onCorrect(); }
    else { setWrong(label); onWrong(orderSoFarWords([...tapped, label])); window.setTimeout(() => setWrong(null), 600); }
  };
  return (
    <Shell badge={task.badgeLabel ?? "Order by Area"} prompt={task.prompt} speakText={task.speakText ?? task.prompt}>
      <p className="text-center text-base font-black text-[#5b21b6]">Tap from smallest → largest area</p>
      <div className="grid grid-cols-3 gap-2">
        {shapes.map((s, index) => { const order = tapped.indexOf(s.label); return (
          <button key={s.label} type="button" disabled={order >= 0} onClick={() => tap(s.label)} className={`relative flex flex-col items-center gap-1 rounded-[20px] border-2 p-2 transition ${wrong === s.label ? "border-[#C0564E] bg-[#FCE0E0]" : order >= 0 ? "border-[rgba(15,118,110,0.6)] bg-[rgba(15,118,110,0.12)]" : "border-[rgba(214,184,108,0.55)] bg-[rgba(255,252,245,0.96)] hover:-translate-y-0.5"}`}>
            <span className="text-lg">{s.emoji}</span>
            {/* The order number sits inside the card's corner (over the edge the last column's was cut in half) and after the
                picture, so the Level 3-4 look's "first span is the picture" size never turns it into a 38 px digit. */}
            {order >= 0 ? <span className="absolute right-1.5 top-1.5 flex h-7 w-7 items-center justify-center rounded-full bg-[#0f766e] text-sm font-black text-white">{order + 1}</span> : null}
            <Tiles cells={s.cells} gridW={s.gridW} gridH={s.gridH} filled={new Set(s.cells.map(([c, r]) => cellKey(c, r)))} size={sizes[index]} />
          </button>
        ); })}
      </div>
      {quizOrder ? <OrderUndo count={tapped.length} locked={tapped.length >= shapes.length} onUndo={() => setTapped(tapped.slice(0, -1))} /> : null}
    </Shell>
  );
}

function MiniFill({ cells, gridW, gridH, fillType }: { cells: Array<[number, number]>; gridW: number; gridH: number; fillType: "inside" | "edge" | "partial" }) {
  const filled = fillType === "inside" ? new Set(cells.map(([c, r]) => cellKey(c, r))) : fillType === "partial" ? new Set(cells.slice(0, Math.max(1, Math.floor(cells.length / 2))).map(([c, r]) => cellKey(c, r))) : new Set<string>();
  return <Tiles cells={cells} gridW={gridW} gridH={gridH} filled={filled} outline={fillType === "edge"} />;
}

function WhichPartScene({ task, onCorrect, onWrong }: { task: AreaTask; onCorrect: () => void; onWrong: (answer?: string) => void }) {
  const [wrong, setWrong] = useState<string | null>(null);
  const cells = task.cells ?? [];
  return (
    <Shell badge={task.badgeLabel ?? "Which Part Is the Area?"} prompt={task.prompt} speakText={task.speakText ?? task.prompt}>
      <div className="grid grid-cols-3 gap-3">
        {(task.partOptions ?? []).map((o) => (
          <button key={o.id} type="button" onClick={() => (o.id === task.correctPartId ? onCorrect() : (setWrong(o.id), onWrong(AREA_FILL_WORDS[o.fillType]), window.setTimeout(() => setWrong(null), 600)))} className={`rounded-[22px] border-2 p-2 transition hover:-translate-y-0.5 active:scale-[0.98] ${wrong === o.id ? "border-[#C0564E] bg-[#FCE0E0]" : "border-[rgba(214,184,108,0.55)] bg-[rgba(255,252,245,0.96)]"}`}>
            <MiniFill cells={cells} gridW={task.gridW ?? 4} gridH={task.gridH ?? 3} fillType={o.fillType} />
          </button>
        ))}
      </div>
    </Shell>
  );
}

function SameAreaScene({ task, onCorrect, onWrong }: { task: AreaTask; onCorrect: () => void; onWrong: (answer?: string) => void }) {
  const [wrong, setWrong] = useState<string | null>(null);
  const cells = task.cells ?? [];
  const optionSizes = commonTileSizes(task.sameOptions ?? [], 180, 160);
  return (
    <Shell badge={task.badgeLabel ?? "Same Area, Different Shape"} prompt={task.prompt} speakText={task.speakText ?? task.prompt}>
      <div className="flex flex-col items-center gap-1 rounded-[24px] border border-[rgba(214,184,108,0.4)] bg-[rgba(255,252,245,0.96)] p-3">
        <span className="text-sm font-black text-[#a98b52]">This shape has {cells.length} squares</span>
        <Tiles cells={cells} gridW={task.gridW ?? 4} gridH={task.gridH ?? 3} filled={new Set(cells.map(([c, r]) => cellKey(c, r)))} outline size={220} />
      </div>
      <p className="text-center text-base font-black text-[#5b21b6]">Which one has the same area?</p>
      <div className="grid grid-cols-3 gap-3">
        {(task.sameOptions ?? []).map((o, index) => (
          <button key={o.id} type="button" onClick={() => (o.id === task.correctSameId ? onCorrect() : (setWrong(o.id), onWrong(), window.setTimeout(() => setWrong(null), 600)))} className={`rounded-[22px] border-2 p-2 transition hover:-translate-y-0.5 active:scale-[0.98] ${wrong === o.id ? "border-[#C0564E] bg-[#FCE0E0]" : "border-[rgba(214,184,108,0.55)] bg-[rgba(255,252,245,0.96)]"}`}>
            <Tiles cells={o.cells} gridW={o.gridW} gridH={o.gridH} filled={new Set(o.cells.map(([c, r]) => cellKey(c, r)))} size={optionSizes[index]} />
          </button>
        ))}
      </div>
    </Shell>
  );
}

function IntroScene({ task, onCorrect }: { task: AreaTask; onCorrect: () => void }) {
  const cells = task.cells ?? [];
  return (
    <Shell badge={task.badgeLabel ?? "Meazurex Mission"} prompt={task.prompt} speakText={task.speakText ?? task.prompt}>
      <div className="grid gap-3 md:grid-cols-2">
        <div className="rounded-[26px] border border-[rgba(214,184,108,0.4)] bg-[rgba(255,252,245,0.96)] p-3">
          <Tiles cells={cells} gridW={task.gridW ?? 4} gridH={task.gridH ?? 3} filled={new Set(cells.map(([c, r]) => cellKey(c, r)))} outline size={240} />
          <p className="mt-1 text-center text-sm font-black text-[#7c3aed]">{cells.length} {areaUnitLabel(task)}</p>
        </div>
        <div className="rounded-[24px] border border-[rgba(214,184,108,0.45)] bg-[rgba(255,250,240,0.96)] p-4">
          <div className="mb-2 flex items-center gap-2">
            <span className="text-[12px] font-black uppercase tracking-[0.16em] text-[#a98b52]">What is area?</span>
            <span className="rounded-full bg-[rgba(124,58,237,0.12)] px-2 py-0.5 text-[11px] font-black text-[#7c3aed]">the space inside</span>
          </div>
          <p className="text-[17px] font-bold leading-snug text-[#2c1c07]">
            Area is the amount of <span className="font-black text-[#7c3aed]">surface inside</span> a shape.
          </p>
          <p className="mt-2 text-[15px] font-semibold leading-snug text-[#5a4423]">
            We measure it by covering the shape with <span className="font-black">equal squares</span>{task.areaUnit ? <> — each one a <span className="font-black text-[#7c3aed]">{task.areaUnit}</span></> : null} and counting them.
          </p>
          <div className="mt-3 rounded-[16px] border border-[rgba(214,184,108,0.5)] bg-white px-3 py-2 text-center text-[14px] font-bold text-[#2c1c07]">
            <span className="font-black text-[#5b21b6]">Perimeter</span> is the distance around the edge. <span className="font-black text-[#7c3aed]">Area</span> is the space inside.
          </div>
        </div>
      </div>
      <button type="button" onClick={onCorrect} className="mx-auto flex min-h-[60px] items-center justify-center rounded-[24px] border-2 border-[rgba(180,120,20,0.55)] bg-[#fffaf0] px-8 text-xl font-black text-[#2c1c07] shadow-sm transition hover:-translate-y-0.5 active:scale-[0.98]">Let&apos;s build! →</button>
    </Shell>
  );
}

/* ── Equal or Different? — two shapes; same area or different area ── */
function SameDiffScene({ task, onCorrect, onWrong }: { task: AreaTask; onCorrect: () => void; onWrong: (answer?: string) => void }) {
  const cmp = task.compareShapes!;
  const same = cmp.a.cells.length === cmp.b.cells.length;
  const [wrong, setWrong] = useState<string | null>(null);
  const pick = (choice: "same" | "diff") => {
    if ((choice === "same") === same) onCorrect();
    else { setWrong(choice); onWrong(); window.setTimeout(() => setWrong(null), 600); }
  };
  // Level 4: the two shapes are drawn at most 200 px tall, so the answers and Next stay on an iPad screen.
  const [sizeA, sizeB] = sharedTileSizes(cmp.a, cmp.b, useLessonLevel() === 4 ? 200 : undefined);
  const renderShapeCard = ({ s }: { s: typeof cmp.a }) => (
    <div className="flex flex-col items-center gap-1 rounded-[24px] border-2 border-[rgba(214,184,108,0.55)] bg-[rgba(255,252,245,0.96)] p-3">
      <span className="text-2xl">{s.emoji}</span>
      <Tiles cells={s.cells} gridW={s.gridW} gridH={s.gridH} filled={new Set(s.cells.map(([c, r]) => cellKey(c, r)))} outline size={s === cmp.a ? sizeA : sizeB} />
      <span className="text-base font-black text-[#2c1c07]">{s.label}</span>
    </div>
  );
  return (
    <Shell badge={task.badgeLabel ?? "Equal or Different?"} prompt={task.prompt} speakText={task.speakText ?? task.prompt}>
      <div className="grid grid-cols-2 gap-3">{renderShapeCard({ s: cmp.a })}{renderShapeCard({ s: cmp.b })}</div>
      <div className="grid grid-cols-2 gap-3">
        <button type="button" onClick={() => pick("same")} className={`min-h-[68px] rounded-[24px] border-2 px-4 text-lg font-black text-[#2c1c07] shadow-sm transition hover:-translate-y-0.5 ${wrong === "same" ? "border-[#C0564E] bg-[#FCE0E0]" : "border-[rgba(214,184,108,0.55)] bg-[#fffaf0]"}`}>Same area</button>
        <button type="button" onClick={() => pick("diff")} className={`min-h-[68px] rounded-[24px] border-2 px-4 text-lg font-black text-[#2c1c07] shadow-sm transition hover:-translate-y-0.5 ${wrong === "diff" ? "border-[#C0564E] bg-[#FCE0E0]" : "border-[rgba(214,184,108,0.55)] bg-[#fffaf0]"}`}>Different area</button>
      </div>
    </Shell>
  );
}

/* ── Level 5 W4: rows / columns / arrays ── */
const ROW_HL = "rgba(245,158,11,0.5)";
// An array drawn beside its answer or its explanation is no taller than this, so a tall garden keeps Check, Next and
// "Let's build!" on an iPad screen (1180 x 820): at full width an 8-row array put Next at 1011 in the Level 5 Week 4
// quiz, and a 6-row intro put "Let's build!" at 865-925.
const ARRAY_IPAD_MAX_HEIGHT = 248;
const COL_HL = "rgba(13,148,136,0.45)";

/** [maxHeight]: the tallest the grid may draw, in px; a tall, narrow array draws narrower to keep within it. */
function ArrayGrid({ gridW, gridH, rowsOn, colsOn, onRowTap, onColTap, reveal, size, maxHeight }: {
  gridW: number; gridH: number;
  rowsOn?: Set<number>; colsOn?: Set<number>;
  onRowTap?: (r: number) => void; onColTap?: (c: number) => void;
  reveal?: boolean; size?: number; maxHeight?: number;
}) {
  const w = gridW * U + PAD * 2, h = gridH * U + PAD * 2;
  const maxWidth = size ?? Math.min(w, 360);
  const R = Array.from({ length: gridH }, (_, i) => i);
  const C = Array.from({ length: gridW }, (_, i) => i);
  const colDelayBase = gridH * 0.24 + 0.6; // columns pulse after the rows finish
  return (
    <div className="mx-auto" style={{ maxWidth: maxHeight ? Math.min(maxWidth, Math.floor((w * maxHeight) / h)) : maxWidth }}>
      <svg viewBox={`0 0 ${w} ${h}`} width="100%" role="img" aria-label={`${gridH} rows by ${gridW} columns`}>
        <style>{"@keyframes mlPulse{0%{opacity:0}35%{opacity:1}75%{opacity:1}100%{opacity:0}}"}</style>
        {R.map((r) => C.map((c) => (
          <rect key={`b${c}-${r}`} x={PAD + c * U} y={PAD + r * U} width={U} height={U} rx={5} fill={TILE_BG} stroke={TILE} strokeWidth={1.4} />
        )))}
        {R.map((r) => (rowsOn?.has(r) ? <rect key={`r${r}`} x={PAD} y={PAD + r * U} width={gridW * U} height={U} rx={6} fill={ROW_HL} /> : null))}
        {C.map((c) => (colsOn?.has(c) ? <rect key={`c${c}`} x={PAD + c * U} y={PAD} width={U} height={gridH * U} rx={6} fill={COL_HL} /> : null))}
        {reveal ? (
          <>
            {R.map((r) => <rect key={`rr${r}`} x={PAD} y={PAD + r * U} width={gridW * U} height={U} rx={6} fill={ROW_HL} style={{ opacity: 0, animation: "mlPulse 1.1s ease forwards", animationDelay: `${r * 0.24}s` }} />)}
            {C.map((c) => <rect key={`cc${c}`} x={PAD + c * U} y={PAD} width={U} height={gridH * U} rx={6} fill={COL_HL} style={{ opacity: 0, animation: "mlPulse 1.1s ease forwards", animationDelay: `${colDelayBase + c * 0.2}s` }} />)}
          </>
        ) : null}
        {R.map((r) => C.map((c) => (
          <rect key={`g${c}-${r}`} x={PAD + c * U} y={PAD + r * U} width={U} height={U} rx={5} fill="none" stroke="rgba(124,58,237,0.55)" strokeWidth={1.3} />
        )))}
        {/* Rows and columns are buttons: Tab reaches each, Enter or Space lights it (ML5-25). */}
        {onRowTap ? R.map((r) => <rect key={`tr${r}`} x={PAD} y={PAD + r * U} width={gridW * U} height={U} fill="transparent" style={{ cursor: "pointer" }} role="button" tabIndex={0} aria-label={`Row ${r + 1}`} aria-pressed={!!rowsOn?.has(r)} className="outline-none focus-visible:stroke-[#7c3aed] focus-visible:[stroke-width:3]" onKeyDown={(event) => { if (event.key === "Enter" || event.key === " ") { event.preventDefault(); onRowTap(r); } }} onClick={() => onRowTap(r)} />) : null}
        {onColTap ? C.map((c) => <rect key={`tc${c}`} x={PAD + c * U} y={PAD} width={U} height={gridH * U} fill="transparent" style={{ cursor: "pointer" }} role="button" tabIndex={0} aria-label={`Column ${c + 1}`} aria-pressed={!!colsOn?.has(c)} className="outline-none focus-visible:stroke-[#7c3aed] focus-visible:[stroke-width:3]" onKeyDown={(event) => { if (event.key === "Enter" || event.key === " ") { event.preventDefault(); onColTap(c); } }} onClick={() => onColTap(c)} />) : null}
      </svg>
    </div>
  );
}

function ArrayReadout({ gridH, gridW, unit, showTotal }: { gridH: number; gridW: number; unit: string; showTotal?: boolean }) {
  return (
    <div className="flex flex-wrap items-center justify-center gap-2 rounded-[18px] border border-[rgba(214,184,108,0.5)] bg-white px-3 py-2 text-lg font-black">
      <span className="rounded-[10px] px-2 py-0.5 text-[#b45309]" style={{ background: "rgba(245,158,11,0.16)" }}>{gridH} rows</span>
      <span className="text-[#a98b52]">×</span>
      <span className="rounded-[10px] px-2 py-0.5 text-[#0f766e]" style={{ background: "rgba(13,148,136,0.14)" }}>{gridW} columns</span>
      {showTotal ? <><span className="text-[#a98b52]">=</span><span className="text-[#7c3aed]">{gridW * gridH} {unit}</span></> : null}
    </div>
  );
}

function RowColScene({ task, dir, onCorrect, onWrong }: { task: AreaTask; dir: "rows" | "columns"; onCorrect: () => void; onWrong: (response?: string, correctAnswer?: string) => void }) {
  const gridW = task.gridW ?? 4, gridH = task.gridH ?? 3;
  const total = dir === "rows" ? gridH : gridW;
  // Level 5 types the count: no running "n of total" counter, which gave the answer away (ML5-11).
  const typedCount = rowColTypedTask(useLessonLevel());
  const [on, setOn] = useState<Set<number>>(new Set());
  const done = on.size === total;
  const tap = (i: number) => { if (on.has(i)) return; const n = new Set(on); n.add(i); setOn(n); };
  const word = dir === "rows" ? "row" : "column";
  const tappable = typedCount || !done;
  return (
    <Shell badge={task.badgeLabel ?? (dir === "rows" ? "Count the Rows" : "Count the Columns")} prompt={task.prompt} speakText={task.speakText ?? task.prompt}>
      <div className={typedCount ? "grid gap-4 md:grid-cols-[minmax(0,1fr)_280px] md:items-center" : undefined}>
        <div className="rounded-[26px] border border-[rgba(214,184,108,0.4)] bg-[rgba(255,252,245,0.96)] p-3">
          {task.context ? <div className="mb-1 text-center text-[12px] font-black uppercase tracking-[0.14em] text-[#a98b52]">{task.emoji} {task.context}</div> : null}
          <ArrayGrid gridW={gridW} gridH={gridH} rowsOn={dir === "rows" ? on : undefined} colsOn={dir === "columns" ? on : undefined} onRowTap={dir === "rows" && tappable ? tap : undefined} onColTap={dir === "columns" && tappable ? tap : undefined} />
          {typedCount
            ? <p className="mt-2 text-center text-base font-black text-[#a98b52]">Tap each {word} to light it up, then type how many.</p>
            : <p className={`mt-2 text-center text-base font-black ${done ? "text-[#16a34a]" : "text-[#a98b52]"}`}>{done ? `🎉 ${total} ${dir}!` : `Tap each ${word} to light it up — ${on.size}`}</p>}
        </div>
        {typedCount
          ? <MeasureTypedNumber label={`How many ${dir}?`} unit="" answer={total} onCorrect={onCorrect} onWrong={(response) => onWrong(response, String(total))} />
          : null}
      </div>
      {!typedCount && done ? (
        <button type="button" onClick={onCorrect} className="mx-auto flex min-h-[58px] items-center justify-center rounded-[24px] border-2 border-[#5b21b6] bg-[#5b21b6] px-8 text-lg font-black uppercase text-white shadow-sm transition hover:-translate-y-0.5">Confirm — {total} {dir}</button>
      ) : null}
    </Shell>
  );
}

/* ── Levels 5-6: drag the rectangle to cover the dashed outline, then type its area ──
 * The rectangle grows from one corner as the child drags; the readout counts rows and columns, not
 * the area. Once it covers the dashed outline the box opens, and the typed area is marked against
 * the same answer the choices were ("36", "36 m²").
 * ───────────────────────────────────────────────────────────────────────────*/
function DragRectangleScene({ task, onCorrect, onWrong }: { task: AreaTask; onCorrect: () => void; onWrong: (answer?: string) => void }) {
  const [size, setSize] = useState({ cols: 1, rows: 1 });
  // Level 5 (Week 8 Lesson 1's tall gardens): the readout sits beside a grid no taller than 290 px, so
  // Next stays on a 1180x820 screen after a right answer (L5 round 6). Level 6 keeps its layout.
  const compact = useLessonLevel() === 5;
  if (!rectangleArea(task)) return null;
  const fits = size.cols === task.gridW && size.rows === task.gridH;
  return (
    <Shell badge={task.badgeLabel ?? "Drag the Rectangle"} prompt={task.prompt} speakText={task.speakText ?? task.prompt}>
      <div className="grid gap-4 md:grid-cols-[minmax(0,1fr)_280px] md:items-center">
        <div className="space-y-2 rounded-[26px] border border-[rgba(214,184,108,0.4)] bg-[rgba(255,252,245,0.96)] p-3">
          {task.context ? <div className="text-center text-[12px] font-black uppercase tracking-[0.14em] text-[#a98b52]">{task.emoji} {task.context}</div> : null}
          <DragRectangle cols={size.cols} rows={size.rows} room={rectangleRoom(task.gridW, task.gridH)} target={{ cols: task.gridW, rows: task.gridH }} onResize={(cols, rows) => setSize({ cols, rows })}
            {...(compact ? { maxHeight: 290, readoutBeside: true } : {})} />
        </div>
        <MeasureTypedNumber label="What is the area?" unit={areaUnitLabel(task)} answer={task.correctNumber} ready={fits}
          waitingNote="Drag the rectangle to cover the dashed outline first." onCorrect={onCorrect} onWrong={onWrong} />
      </div>
    </Shell>
  );
}

/**
 * The weekly quiz's rectangle: the grid is the question, and the area is typed. No rectangle to drag
 * over a dashed outline and no live rows × columns readout, which walk the child to the answer.
 */
function QuizArrayAreaScene({ task, onCorrect, onWrong }: { task: AreaTask & { gridW: number; gridH: number; correctNumber: number }; onCorrect: () => void; onWrong: () => void }) {
  return (
    <Shell badge={task.badgeLabel ?? "How Many Squares?"} prompt={task.prompt} speakText={task.speakText ?? task.prompt}>
      <div className="grid gap-4 md:grid-cols-[minmax(0,1fr)_280px] md:items-center">
        <div className="space-y-2 rounded-[26px] border border-[rgba(214,184,108,0.4)] bg-[rgba(255,252,245,0.96)] p-3">
          {task.context ? <div className="text-center text-[12px] font-black uppercase tracking-[0.14em] text-[#a98b52]">{task.emoji} {task.context}</div> : null}
          <ArrayGrid gridW={task.gridW} gridH={task.gridH} size={320} maxHeight={ARRAY_IPAD_MAX_HEIGHT} />
        </div>
        <MeasureTypedNumber label="What is the area?" unit={areaUnitLabel(task)} answer={task.correctNumber} onCorrect={onCorrect} onWrong={onWrong} />
      </div>
    </Shell>
  );
}

function ArrayAreaScene({ task, onCorrect, onWrong, assessmentMode }: { task: AreaTask; onCorrect: () => void; onWrong: (answer?: string) => void; assessmentMode: boolean }) {
  const dragged = dragRectangleTask(useLessonLevel(), task);
  if (dragged) return assessmentMode ? <QuizArrayAreaScene task={task} onCorrect={onCorrect} onWrong={onWrong} /> : <DragRectangleScene task={task} onCorrect={onCorrect} onWrong={onWrong} />;
  const gridW = task.gridW ?? 4, gridH = task.gridH ?? 3;
  const unit = areaUnitLabel(task);
  const spoken = areaUnitSpoken(task);
  return (
    <Shell badge={task.badgeLabel ?? "How Many Squares?"} prompt={task.prompt} speakText={task.speakText ?? task.prompt}>
      <div className="rounded-[26px] border border-[rgba(214,184,108,0.4)] bg-[rgba(255,252,245,0.96)] p-3 space-y-2">
        {task.context ? <div className="text-center text-[12px] font-black uppercase tracking-[0.14em] text-[#a98b52]">{task.emoji} {task.context}</div> : null}
        <ArrayGrid gridW={gridW} gridH={gridH} size={320} />
        <ArrayReadout gridH={gridH} gridW={gridW} unit={unit} />
      </div>
      <div className="grid grid-cols-3 gap-3">
        {(task.options ?? []).map((n) => (
          <button key={n} type="button" onClick={() => (n === task.correctNumber ? onCorrect() : onWrong())} className="relative flex min-h-[64px] items-center justify-center rounded-[22px] border-2 border-[rgba(214,184,108,0.55)] bg-[#fffaf0] text-xl font-black text-[#2c1c07] shadow-sm transition hover:-translate-y-0.5 active:scale-[0.98]">
            <span className="absolute right-1 top-1 z-10"><OptionReadAloudButton text={`${n} ${spoken}`} /></span>{n} {unit}
          </button>
        ))}
      </div>
    </Shell>
  );
}

function AreaKeypad({ answer, unit, onCorrect, onWrong, hint }: { answer: number; unit: string; onCorrect: () => void; onWrong: () => void; hint?: string }) {
  const [typed, setTyped] = useState("");
  const [status, setStatus] = useState<"idle" | "wrong">("idle");
  const add = (d: string) => { setStatus("idle"); setTyped((c) => (c === "0" ? d : c.length >= 3 ? c : `${c}${d}`)); };
  const check = () => { if (!typed) return; if (Number(typed) === answer) onCorrect(); else { setStatus("wrong"); onWrong(); } };
  const hintText = hint ?? "Rows × columns = area.";
  return (
    <div className="rounded-[24px] border-2 border-[rgba(214,184,108,0.52)] bg-white p-3 shadow-sm">
      <div className={`mb-2 flex items-center justify-center gap-2 rounded-[20px] border-2 px-4 py-2 ${status === "wrong" ? "border-[#C0564E] bg-[#FCE0E0]" : "border-[rgba(214,184,108,0.58)] bg-[#fffaf0]"}`}>
        <div className="min-w-[64px] text-center text-3xl font-black tabular-nums text-[#2c1c07]">{typed || "?"}</div>
        <div className="text-xl font-black text-[#7c3aed]">{unit}</div>
      </div>
      <div className="mb-2 text-center text-xs font-bold text-[#6b4d23]">{status === "wrong" ? "Try again." : hintText}</div>
      <div className="grid grid-cols-3 gap-2">
        {["1", "2", "3", "4", "5", "6", "7", "8", "9"].map((d) => (
          <button key={d} type="button" onClick={() => add(d)} className="rounded-[16px] border-2 border-[rgba(214,184,108,0.58)] bg-[#fff7df] py-2.5 text-2xl font-black text-[#2c1c07] shadow-sm transition hover:-translate-y-0.5">{d}</button>
        ))}
        <button type="button" onClick={() => { setStatus("idle"); setTyped(""); }} className="rounded-[16px] border-2 border-[rgba(214,184,108,0.58)] bg-white py-2.5 text-sm font-black uppercase text-[#7c4a12] shadow-sm">Clear</button>
        <button type="button" onClick={() => add("0")} className="rounded-[16px] border-2 border-[rgba(214,184,108,0.58)] bg-[#fff7df] py-2.5 text-2xl font-black text-[#2c1c07] shadow-sm">0</button>
        <button type="button" onClick={check} className="rounded-[16px] border-2 border-[#7c3aed] bg-[#7c3aed] py-2.5 text-lg font-black uppercase text-white shadow-sm transition hover:-translate-y-0.5">Go</button>
      </div>
    </div>
  );
}

function CalcAreaScene({ task, onCorrect, onWrong }: { task: AreaTask; onCorrect: () => void; onWrong: (answer?: string) => void }) {
  const gridW = task.gridW ?? 4, gridH = task.gridH ?? 3;
  return (
    <Shell badge={task.badgeLabel ?? "Find the Area"} prompt={task.prompt} speakText={task.speakText ?? task.prompt}>
      <div className="grid gap-3 md:grid-cols-[minmax(0,1fr)_280px]">
        <div className="rounded-[26px] border border-[rgba(214,184,108,0.4)] bg-[rgba(255,252,245,0.96)] p-3 space-y-2">
          {task.context ? <div className="text-center text-[12px] font-black uppercase tracking-[0.14em] text-[#a98b52]">{task.emoji} {task.context}</div> : null}
          <ArrayGrid gridW={gridW} gridH={gridH} />
          <ArrayReadout gridH={gridH} gridW={gridW} unit={areaUnitLabel(task)} />
        </div>
        <AreaKeypad answer={task.answerValue ?? gridW * gridH} unit={areaUnitLabel(task)} onCorrect={onCorrect} onWrong={onWrong} />
      </div>
    </Shell>
  );
}

function SpotMistakeScene({ task, onCorrect, onWrong, assessmentMode }: { task: AreaTask; onCorrect: () => void; onWrong: (answer?: string) => void; assessmentMode: boolean }) {
  const typedAnswer = areaTypedTask(useLessonLevel(), task);
  const gridW = task.gridW ?? 4, gridH = task.gridH ?? 3;
  const unit = areaUnitLabel(task);
  const spoken = areaUnitSpoken(task);
  const gridPanel = (
    <div className="rounded-[26px] border border-[rgba(214,184,108,0.4)] bg-[rgba(255,252,245,0.96)] p-3 space-y-2">
      <ArrayGrid gridW={gridW} gridH={gridH} size={320} maxHeight={typedAnswer ? ARRAY_IPAD_MAX_HEIGHT : undefined} />
      {/* A quiz shows the grid only: reading its rows and columns is part of the question. */}
      {assessmentMode ? null : <ArrayReadout gridH={gridH} gridW={gridW} unit={unit} />}
    </div>
  );
  // Beside the grid, the working is one line in the narrow answer column.
  const statement = task.statement ? <div className={`rounded-[18px] border border-[rgba(192,86,78,0.28)] bg-[rgba(252,224,224,0.5)] px-4 py-2 text-center font-black text-[#7c2d12] ${typedAnswer ? "text-base" : "text-lg"}`}>{task.statement}</div> : null;
  return (
    <Shell badge={task.badgeLabel ?? "Professor Gauge's Mistake"} prompt={task.prompt} speakText={task.speakText ?? task.prompt}>
      {typedAnswer ? (
        // Typed (Level 5 Week 4 lesson and quiz): Professor Gauge's working and the box sit beside the grid, so
        // Check and Next stay on an iPad screen (1180 x 820) for an 8-row array.
        <div className="grid gap-4 md:grid-cols-[minmax(0,1fr)_280px] md:items-center">
          {gridPanel}
          <div className="space-y-3">
            {statement}
            <MeasureTypedNumber label="What is the correct area?" unit={unit} answer={task.correctNumber!} onCorrect={onCorrect} onWrong={onWrong} />
          </div>
        </div>
      ) : (
        <>
          {gridPanel}
          {statement}
          <div className="grid grid-cols-3 gap-3">
            {(task.options ?? []).map((n) => (
              <button key={n} type="button" onClick={() => (n === task.correctNumber ? onCorrect() : onWrong())} className="relative flex min-h-[64px] items-center justify-center rounded-[22px] border-2 border-[rgba(214,184,108,0.55)] bg-[#fffaf0] text-xl font-black text-[#2c1c07] shadow-sm transition hover:-translate-y-0.5 active:scale-[0.98]">
                <span className="absolute right-1 top-1 z-10"><OptionReadAloudButton text={`${n} ${spoken}`} /></span>{n} {unit}
              </button>
            ))}
          </div>
        </>
      )}
    </Shell>
  );
}

function ArrayIntroScene({ task, onCorrect }: { task: AreaTask; onCorrect: () => void }) {
  const gridW = task.gridW ?? 5, gridH = task.gridH ?? 3;
  return (
    <Shell badge={task.badgeLabel ?? "Meazurex Mission"} prompt={task.prompt} speakText={task.speakText ?? task.prompt}>
      <div className="grid gap-3 md:grid-cols-2">
        <div className="rounded-[26px] border border-[rgba(214,184,108,0.4)] bg-[rgba(255,252,245,0.96)] p-3">
          <ArrayGrid gridW={gridW} gridH={gridH} reveal size={300} maxHeight={ARRAY_IPAD_MAX_HEIGHT} />
        </div>
        <div className="rounded-[24px] border border-[rgba(214,184,108,0.45)] bg-[rgba(255,250,240,0.96)] p-4">
          <div className="mb-2 text-[12px] font-black uppercase tracking-[0.16em] text-[#a98b52]">Look for the pattern</div>
          <p className="text-[17px] font-bold leading-snug text-[#2c1c07]">
            Instead of counting every tile, see the <span className="font-black text-[#b45309]">rows</span> and <span className="font-black text-[#0f766e]">columns</span>.
          </p>
          <p className="mt-2 text-[15px] font-semibold leading-snug text-[#5a4423]">
            Every row has the same number of squares — so <span className="font-black">rows × columns</span> tells you the total.
          </p>
          <div className="mt-3"><ArrayReadout gridH={gridH} gridW={gridW} unit={areaUnitLabel(task)} showTotal /></div>
        </div>
      </div>
      <button type="button" onClick={onCorrect} className="mx-auto flex min-h-[60px] items-center justify-center rounded-[24px] border-2 border-[rgba(180,120,20,0.55)] bg-[#fffaf0] px-8 text-xl font-black text-[#2c1c07] shadow-sm transition hover:-translate-y-0.5 active:scale-[0.98]">Let&apos;s build! →</button>
    </Shell>
  );
}

/* ── L5 W5: same area, different perimeter (discover → reveal → Gauge) ── */
function InvestigateScene({ task, onCorrect, onWrong }: { task: AreaTask; onCorrect: () => void; onWrong: (answer?: string) => void }) {
  const cmp = task.compareShapes!;
  const areaA = cmp.a.cells.length, areaB = cmp.b.cells.length;
  const periA = areaShapePerimeter(cmp.a), periB = areaShapePerimeter(cmp.b);
  const sameArea = areaA === areaB, samePeri = periA === periB;
  const correct = sameArea && samePeri ? "both" : sameArea ? "area" : "perimeter";
  const [phase, setPhase] = useState<"notice" | "reveal">("notice");
  const [wrong, setWrong] = useState<string | null>(null);
  const pick = (c: string) => {
    if (c === correct) setPhase("reveal");
    else { setWrong(c); onWrong(); window.setTimeout(() => setWrong(null), 600); }
  };
  const bigger = periA >= periB ? cmp.a.label : cmp.b.label;
  const [sizeA, sizeB] = sharedTileSizes(cmp.a, cmp.b);
  const renderCard = ({ s, area, peri }: { s: typeof cmp.a; area: number; peri: number }) => (
    <div className="flex flex-col items-center gap-1 rounded-[24px] border-2 border-[rgba(214,184,108,0.55)] bg-[rgba(255,252,245,0.96)] p-3">
      <span className="text-base font-black text-[#2c1c07]">{s.emoji} {s.label}</span>
      <Tiles cells={s.cells} gridW={s.gridW} gridH={s.gridH} filled={new Set(s.cells.map(([c, r]) => cellKey(c, r)))} outline={phase === "notice"} glow={phase === "reveal"} size={s === cmp.a ? sizeA : sizeB} />
      {phase === "reveal" ? (
        <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
          <span className="rounded-full px-3 py-1 text-sm font-black text-[#7c3aed]" style={{ background: "rgba(124,58,237,0.14)" }}>Area {area} m²</span>
          <span className="rounded-full px-3 py-1 text-sm font-black text-[#b45309]" style={{ background: "rgba(245,158,11,0.16)" }}>Perimeter {peri} m</span>
        </div>
      ) : null}
    </div>
  );
  const btn = (id: string, label: string) => (
    <button type="button" onClick={() => pick(id)} className={`min-h-[62px] rounded-[22px] border-2 px-3 text-base font-black text-[#2c1c07] shadow-sm transition hover:-translate-y-0.5 ${wrong === id ? "border-[#C0564E] bg-[#FCE0E0]" : "border-[rgba(214,184,108,0.55)] bg-[#fffaf0]"}`}>{label}</button>
  );
  return (
    <Shell badge={task.badgeLabel ?? "What Do You Notice?"} prompt={task.prompt} speakText={task.speakText ?? task.prompt}>
      <div className="grid grid-cols-2 gap-3">
        {renderCard({ s: cmp.a, area: areaA, peri: periA })}
        {renderCard({ s: cmp.b, area: areaB, peri: periB })}
      </div>
      {phase === "notice" ? (
        <>
          <p className="text-center text-base font-black text-[#5b21b6]">Which is true?</p>
          <div className="grid grid-cols-3 gap-3">
            {btn("area", "Same area")}
            {btn("perimeter", "Same perimeter")}
            {btn("both", "Both")}
          </div>
        </>
      ) : (
        <>
          <div className="rounded-[18px] border border-[rgba(214,184,108,0.5)] bg-[rgba(255,250,240,0.96)] px-4 py-3 text-center text-[15px] font-bold text-[#2c1c07]">
            {sameArea
              ? <>Same space covered — but the <span className="font-black text-[#b45309]">{bigger}</span> needs more fencing!</>
              : <>Same fence all the way around — but they cover a different amount of space!</>}
          </div>
          <button type="button" onClick={onCorrect} className="mx-auto flex min-h-[58px] items-center justify-center rounded-[24px] border-2 border-[#5b21b6] bg-[#5b21b6] px-8 text-lg font-black uppercase text-white shadow-sm transition hover:-translate-y-0.5">Got it →</button>
        </>
      )}
    </Shell>
  );
}

/* ── Level 6 W1: the area formula (discover → generalise → apply) ── */
const LEN_COLOR = "#0f766e"; // length = columns (teal)
const WID_COLOR = "#b45309"; // width = rows (amber)

function linearUnit(task: AreaTask): string {
  return task.areaUnit === "cm²" ? "cm" : task.areaUnit === "m²" ? "m" : "units";
}
function allSet(n: number): Set<number> { return new Set(Array.from({ length: n }, (_, i) => i)); }

/** A plain labelled rectangle (length × width) — no grid until `showGrid`. */
export function DimRect({ length, width, unit, showGrid, size, widthLabel }: { length: number; width: number; unit: string; showGrid?: boolean; size?: number; widthLabel?: string }) {
  const cell = Math.max(12, Math.min((size ?? 300) / length, 200 / width, 40));
  const w = cell * length, h = cell * width;
  const PADX = 58, PADY = 42, x0 = PADX, y0 = PADY;
  const VW = w + PADX * 2, VH = h + PADY * 2;
  const cols = Array.from({ length: length - 1 }, (_, i) => i + 1);
  const rows = Array.from({ length: width - 1 }, (_, i) => i + 1);
  return (
    <div className="mx-auto" style={{ maxWidth: VW }}>
      <svg viewBox={`0 0 ${VW} ${VH}`} width="100%" role="img" aria-label={`rectangle ${length} by ${widthLabel ?? width} ${unit}`}>
        <rect x={x0} y={y0} width={w} height={h} rx={7} fill="rgba(124,58,237,0.13)" stroke="#7c3aed" strokeWidth={3} />
        {showGrid ? (
          <g>
            {cols.map((c) => <line key={`vc${c}`} x1={x0 + c * cell} y1={y0} x2={x0 + c * cell} y2={y0 + h} stroke="rgba(124,58,237,0.4)" strokeWidth={1.2} />)}
            {rows.map((r) => <line key={`hr${r}`} x1={x0} y1={y0 + r * cell} x2={x0 + w} y2={y0 + r * cell} stroke="rgba(124,58,237,0.4)" strokeWidth={1.2} />)}
          </g>
        ) : null}
        {/* top length dimension */}
        <line x1={x0} y1={y0 - 16} x2={x0 + w} y2={y0 - 16} stroke={LEN_COLOR} strokeWidth={2} />
        <line x1={x0} y1={y0 - 21} x2={x0} y2={y0 - 11} stroke={LEN_COLOR} strokeWidth={2} />
        <line x1={x0 + w} y1={y0 - 21} x2={x0 + w} y2={y0 - 11} stroke={LEN_COLOR} strokeWidth={2} />
        <g>
          <rect x={x0 + w / 2 - 34} y={y0 - 30} width={68} height={27} rx={9} fill={LEN_COLOR} />
          <text x={x0 + w / 2} y={y0 - 11} textAnchor="middle" fontSize={15} fontWeight={900} fill="#fff">{length} {unit}</text>
        </g>
        {/* left width dimension */}
        <line x1={x0 - 16} y1={y0} x2={x0 - 16} y2={y0 + h} stroke={WID_COLOR} strokeWidth={2} />
        <line x1={x0 - 21} y1={y0} x2={x0 - 11} y2={y0} stroke={WID_COLOR} strokeWidth={2} />
        <line x1={x0 - 21} y1={y0 + h} x2={x0 - 11} y2={y0 + h} stroke={WID_COLOR} strokeWidth={2} />
        <g>
          <rect x={x0 - 50} y={y0 + h / 2 - 13} width={68} height={27} rx={9} fill={WID_COLOR} />
          <text x={x0 - 16} y={y0 + h / 2 + 6} textAnchor="middle" fontSize={15} fontWeight={900} fill="#fff">{widthLabel ?? width} {unit}</text>
        </g>
      </svg>
    </div>
  );
}

function ContextLine({ task }: { task: AreaTask }) {
  if (!task.context) return null;
  return <div className="text-center text-[12px] font-black uppercase tracking-[0.14em] text-[#a98b52]">{task.emoji} {task.context}</div>;
}

/* L1-C — Predict rows × columns, then the grid reveals to confirm the pattern. */
function PredictScene({ task, onCorrect, onWrong }: { task: AreaTask; onCorrect: () => void; onWrong: (answer?: string) => void }) {
  const gridW = task.gridW ?? 4, gridH = task.gridH ?? 3;
  const unit = areaUnitLabel(task);
  const answer = task.answerValue ?? gridW * gridH;
  const [revealed, setRevealed] = useState(false);
  return (
    <Shell badge={task.badgeLabel ?? "Discover the Pattern"} prompt={task.prompt} speakText={task.speakText ?? task.prompt}>
      {!revealed ? (
        <div className="grid gap-3 md:grid-cols-[minmax(0,1fr)_280px]">
          <div className="rounded-[26px] border border-[rgba(214,184,108,0.4)] bg-[rgba(255,252,245,0.96)] p-3 space-y-2">
            <ArrayGrid gridW={gridW} gridH={gridH} rowsOn={allSet(gridH)} colsOn={allSet(gridW)} />
            <div className="flex flex-wrap items-center justify-center gap-2 rounded-[18px] border border-[rgba(214,184,108,0.5)] bg-white px-3 py-2 text-lg font-black">
              <span className="rounded-[10px] px-2 py-0.5 text-[#b45309]" style={{ background: "rgba(245,158,11,0.16)" }}>{gridH} rows</span>
              <span className="text-[#a98b52]">×</span>
              <span className="rounded-[10px] px-2 py-0.5 text-[#0f766e]" style={{ background: "rgba(13,148,136,0.14)" }}>{gridW} columns</span>
              <span className="text-[#a98b52]">= ?</span>
            </div>
          </div>
          <AreaKeypad answer={answer} unit={unit} onCorrect={() => setRevealed(true)} onWrong={onWrong} />
        </div>
      ) : (
        <>
          <div className="rounded-[26px] border border-[rgba(214,184,108,0.4)] bg-[rgba(255,252,245,0.96)] p-3 space-y-2">
            <ArrayGrid gridW={gridW} gridH={gridH} reveal size={320} />
            <ArrayReadout gridH={gridH} gridW={gridW} unit={unit} showTotal />
          </div>
          <p className="text-center text-base font-black text-[#16a34a]">🎉 You predicted it — {gridH} × {gridW} = {answer} {unit}!</p>
          <button type="button" onClick={onCorrect} className="mx-auto flex min-h-[58px] items-center justify-center rounded-[24px] border-2 border-[#16a34a] bg-[#16a34a] px-10 text-xl font-black uppercase text-white shadow-sm transition hover:-translate-y-0.5">Next →</button>
        </>
      )}
    </Shell>
  );
}

/* L1 formula reveal — the earned generalisation, revealed step by step. */
function FormulaRevealScene({ task, onCorrect }: { task: AreaTask; onCorrect: () => void }) {
  const gridW = task.gridW ?? 5, gridH = task.gridH ?? 3;
  const unit = areaUnitLabel(task);
  const [step, setStep] = useState(0);
  const steps: Array<{ cap: React.ReactNode; rows?: boolean; cols?: boolean; total?: boolean; formula?: boolean }> = [
    { cap: <>You&apos;ve been counting every square. Watch a faster way…</> },
    { cap: <>The <span className="font-black text-[#b45309]">width</span> is the number of <span className="font-black text-[#b45309]">rows</span> down.</>, rows: true },
    { cap: <>The <span className="font-black text-[#0f766e]">length</span> is the number of <span className="font-black text-[#0f766e]">columns</span> across.</>, cols: true },
    { cap: <>Every row holds the same squares — so <span className="font-black">rows × columns</span> counts them all.</>, rows: true, cols: true, total: true },
    { cap: <>That&apos;s the rule for every rectangle:</>, formula: true },
  ];
  const s = steps[step]!;
  return (
    <Shell badge={task.badgeLabel ?? "You Discovered It!"} prompt={task.prompt} speakText={task.speakText ?? task.prompt}>
      <style>{"@keyframes mlSlideIn{0%{opacity:0;transform:translateY(14px) scale(.9)}100%{opacity:1;transform:none}}"}</style>
      <div className="flex flex-col items-center gap-3 rounded-[26px] border border-[rgba(214,184,108,0.4)] bg-[rgba(255,252,245,0.96)] p-3">
        <div className="flex gap-1.5">{steps.map((_, i) => <span key={i} className={`h-2.5 w-7 rounded-full ${i <= step ? "bg-[#5b21b6]" : "bg-[rgba(124,58,237,0.2)]"}`} />)}</div>
        <ArrayGrid gridW={gridW} gridH={gridH} rowsOn={s.rows ? allSet(gridH) : undefined} colsOn={s.cols ? allSet(gridW) : undefined} size={300} />
        {s.total ? <ArrayReadout gridH={gridH} gridW={gridW} unit={unit} showTotal /> : null}
        {s.formula ? (
          <div style={{ animation: "mlSlideIn .5s ease-out both" }} className="rounded-[20px] border-2 border-[#5b21b6] bg-[rgba(91,33,182,0.06)] px-6 py-4 text-center">
            <div className="text-2xl font-black text-[#5b21b6] sm:text-3xl">Area = length × width</div>
            <div className="mt-1 text-sm font-black text-[#a98b52]">{gridW} × {gridH} = {gridW * gridH} {unit}</div>
          </div>
        ) : null}
        <div className="rounded-[18px] border-2 border-[rgba(91,33,182,0.22)] bg-[rgba(91,33,182,0.05)] px-4 py-3 text-center text-[16px] font-bold text-[#2c1c07]">{s.cap}</div>
      </div>
      {step < steps.length - 1 ? (
        <button type="button" onClick={() => setStep((v) => v + 1)} className="mx-auto flex min-h-[58px] items-center justify-center rounded-[24px] border-2 border-[#5b21b6] bg-[#5b21b6] px-8 text-lg font-black uppercase text-white shadow-sm transition hover:-translate-y-0.5">Next →</button>
      ) : (
        <button type="button" onClick={onCorrect} className="mx-auto flex min-h-[58px] items-center justify-center rounded-[24px] border-2 border-[#16a34a] bg-[#16a34a] px-8 text-lg font-black uppercase text-white shadow-sm transition hover:-translate-y-0.5">Got it — let&apos;s use it! →</button>
      )}
    </Shell>
  );
}

/* L2/L3 opener — teach the formula before using it. */
function FormulaIntroScene({ task, onCorrect }: { task: AreaTask; onCorrect: () => void }) {
  const length = task.gridW ?? 5, width = task.gridH ?? 3;
  const unit = task.areaUnit ?? "m²";
  const lin = unit === "cm²" ? "cm" : "m";
  return (
    <Shell badge={task.badgeLabel ?? "The Area Formula"} prompt={task.prompt} speakText={task.speakText ?? task.prompt}>
      <div className="grid gap-3 md:grid-cols-2">
        <div className="rounded-[26px] border border-[rgba(214,184,108,0.4)] bg-[rgba(255,252,245,0.96)] p-3">
          <DimRect length={length} width={width} unit={lin} showGrid />
          <div className="mt-2 rounded-[16px] border border-[rgba(214,184,108,0.5)] bg-white px-3 py-2 text-center text-lg font-black">
            <span className="text-[#0f766e]">{length}</span>
            <span className="text-[#a98b52]"> × </span>
            <span className="text-[#b45309]">{width}</span>
            <span className="text-[#a98b52]"> = </span>
            <span className="text-[#7c3aed]">{length * width} {unit}</span>
          </div>
        </div>
        <div className="rounded-[24px] border border-[rgba(214,184,108,0.45)] bg-[rgba(255,250,240,0.96)] p-4">
          <div className="mb-2 text-[12px] font-black uppercase tracking-[0.16em] text-[#a98b52]">How the formula works</div>
          <div className="rounded-[16px] border-2 border-[#5b21b6] bg-[rgba(91,33,182,0.06)] px-4 py-3 text-center text-2xl font-black text-[#5b21b6]">Area = length × width</div>
          <p className="mt-3 text-[15px] font-semibold leading-snug text-[#2c1c07]">
            The <span className="font-black text-[#0f766e]">length</span> is how far across. The <span className="font-black text-[#b45309]">width</span> is how far down.
          </p>
          <p className="mt-2 text-[15px] font-semibold leading-snug text-[#5a4423]">
            Multiply them to count <span className="font-black">every square at once</span> — no counting one by one.
          </p>
          <p className="mt-2 text-[14px] font-semibold leading-snug text-[#5a4423]">
            Real spaces are measured in <span className="font-black text-[#7c3aed]">square units</span>: square metres (<span className="font-black">m²</span>) or square centimetres (<span className="font-black">cm²</span>).
          </p>
        </div>
      </div>
      <button type="button" onClick={onCorrect} className="mx-auto flex min-h-[60px] items-center justify-center rounded-[24px] border-2 border-[rgba(180,120,20,0.55)] bg-[#fffaf0] px-8 text-xl font-black text-[#2c1c07] shadow-sm transition hover:-translate-y-0.5 active:scale-[0.98]">Let&apos;s calculate! →</button>
    </Shell>
  );
}

/* L2/L3 — calculate area from labelled dimensions (grid appears only on a miss). */
function CalcDimsScene({ task, onCorrect, onWrong }: { task: AreaTask; onCorrect: () => void; onWrong: (answer?: string) => void }) {
  const length = task.gridW ?? 5, width = task.gridH ?? 3;
  const [missed, setMissed] = useState(false);
  const [peek, setPeek] = useState(false);
  return (
    <Shell badge={task.badgeLabel ?? "Find the Area"} prompt={task.prompt} speakText={task.speakText ?? task.prompt}>
      <div className="grid gap-3 md:grid-cols-[minmax(0,1fr)_280px]">
        <div className="rounded-[26px] border border-[rgba(214,184,108,0.4)] bg-[rgba(255,252,245,0.96)] p-3 space-y-2">
          <ContextLine task={task} />
          <DimRect length={length} width={width} unit={linearUnit(task)} showGrid={peek} />
          {missed ? (
            <button type="button" onClick={() => setPeek(true)} className="mx-auto block rounded-full border-2 border-[rgba(214,184,108,0.6)] bg-white px-4 py-1 text-[12px] font-black uppercase tracking-wide text-[#7c4a12] shadow-sm">{peek ? "Count the squares — length × width" : "Peek the squares"}</button>
          ) : null}
        </div>
        <AreaKeypad answer={task.answerValue ?? length * width} unit={areaUnitLabel(task)} onCorrect={onCorrect} onWrong={() => { setMissed(true); onWrong(); }} />
      </div>
    </Shell>
  );
}

/* L2/L3 — choose the correct area (distractors = perimeter / wrong sides). */
function ChooseAreaScene({ task, onCorrect, onWrong }: { task: AreaTask; onCorrect: () => void; onWrong: (answer?: string) => void }) {
  const typedAnswer = areaTypedTask(useLessonLevel(), task);
  const length = task.gridW ?? 5, width = task.gridH ?? 3;
  const unit = areaUnitLabel(task);
  const spoken = areaUnitSpoken(task);
  const [wrong, setWrong] = useState<number | null>(null);
  return (
    <Shell badge={task.badgeLabel ?? "Choose the Area"} prompt={task.prompt} speakText={task.speakText ?? task.prompt}>
      <div className="rounded-[26px] border border-[rgba(214,184,108,0.4)] bg-[rgba(255,252,245,0.96)] p-3 space-y-1">
        <ContextLine task={task} />
        <DimRect length={length} width={width} unit={linearUnit(task)} />
      </div>
      {typedAnswer ? (
        <MeasureTypedNumber label="What is the area?" unit={areaUnitLabel(task)} answer={task.correctNumber!} onCorrect={onCorrect} onWrong={onWrong} />
      ) : (
      <div className="grid grid-cols-3 gap-3">
        {(task.options ?? []).map((n) => (
          <button key={n} type="button" onClick={() => (n === task.correctNumber ? onCorrect() : (setWrong(n), onWrong(), window.setTimeout(() => setWrong(null), 600)))} className={`relative flex min-h-[66px] items-center justify-center rounded-[22px] border-2 text-xl font-black text-[#2c1c07] shadow-sm transition hover:-translate-y-0.5 active:scale-[0.98] ${wrong === n ? "border-[#C0564E] bg-[#FCE0E0]" : "border-[rgba(214,184,108,0.55)] bg-[#fffaf0]"}`}>
            <span className="absolute right-1 top-1 z-10"><OptionReadAloudButton text={`${n} ${spoken}`} /></span>{n} {unit}
          </button>
        ))}
      </div>
      )}
    </Shell>
  );
}

/* L2/L3 — Professor Gauge's mistake: identify the error in his working. */
function MistakeDimsScene({ task, onCorrect, onWrong }: { task: AreaTask; onCorrect: () => void; onWrong: (answer?: string) => void }) {
  const length = task.gridW ?? 5, width = task.gridH ?? 3;
  const [wrong, setWrong] = useState<string | null>(null);
  return (
    <Shell badge={task.badgeLabel ?? "Professor Gauge's Mistake"} prompt={task.prompt} speakText={task.speakText ?? task.prompt}>
      <div className="rounded-[26px] border border-[rgba(214,184,108,0.4)] bg-[rgba(255,252,245,0.96)] p-3 space-y-1">
        <ContextLine task={task} />
        <DimRect length={length} width={width} unit={linearUnit(task)} />
      </div>
      {task.statement ? <div className="rounded-[18px] border border-[rgba(192,86,78,0.28)] bg-[rgba(252,224,224,0.5)] px-4 py-2 text-center text-lg font-black text-[#7c2d12]">{task.statement}</div> : null}
      <div className="grid gap-3">
        {(task.reasonOptions ?? []).map((r) => (
          <button key={r} type="button" onClick={() => (r === task.correctReason ? onCorrect() : (setWrong(r), onWrong(), window.setTimeout(() => setWrong(null), 600)))} className={`relative flex min-h-[56px] items-center justify-center rounded-[22px] border-2 px-4 text-base font-black text-[#2c1c07] shadow-sm transition hover:-translate-y-0.5 ${wrong === r ? "border-[#C0564E] bg-[#FCE0E0]" : "border-[rgba(214,184,108,0.55)] bg-[#fffaf0]"}`}>
            <span className="absolute right-2 top-2 z-10"><OptionReadAloudButton text={r} /></span>{r}
          </button>
        ))}
      </div>
    </Shell>
  );
}

/* ── Level 6 W2: Breaking Apart Shapes (composite decomposition) ── */
type CRect = { x: number; y: number; w: number; h: number };
const CX_STROKE = ["#2563eb", "#16a34a", "#d97706"];
const CX_FILL = ["rgba(37,99,235,0.18)", "rgba(22,163,74,0.18)", "rgba(217,119,6,0.18)"];

function cxRectCells(r: CRect): Array<[number, number]> {
  const out: Array<[number, number]> = [];
  for (let rr = 0; rr < r.h; rr++) for (let cc = 0; cc < r.w; cc++) out.push([r.x + cc, r.y + rr]);
  return out;
}
function cxUnion(rects: CRect[]): Array<[number, number]> {
  const seen = new Set<string>(); const cells: Array<[number, number]> = [];
  rects.forEach((r) => cxRectCells(r).forEach(([c, rr]) => { const k = `${c},${rr}`; if (!seen.has(k)) { seen.add(k); cells.push([c, rr]); } }));
  return cells;
}
function cxCell(gridW: number, gridH: number, size = 360): number { return Math.max(15, Math.min(size / gridW, 224 / gridH, 42)); }
function cxLin(task: AreaTask): string { return task.areaUnit === "cm²" ? "cm" : task.areaUnit === "m²" ? "m" : ""; }

/** The whole composite shape as one figure (unit squares + bold outline), with
 *  optional tappable candidate cut lines. */
function WholeShape({ gridW, gridH, rects, candidates, wrongId, onPick, size }: {
  gridW: number; gridH: number; rects: CRect[];
  candidates?: Array<{ id: string; orient: "h" | "v"; pos: number; valid: boolean }>;
  wrongId?: string | null; onPick?: (c: { id: string; orient: "h" | "v"; pos: number; valid: boolean }) => void; size?: number;
}) {
  const cell = cxCell(gridW, gridH, size);
  const PAD = 30, W = gridW * cell + PAD * 2, H = gridH * cell + PAD * 2;
  const cells = cxUnion(rects);
  const el = ([c, r, s]: [number, number, Side]): [number, number, number, number] => {
    const x = PAD + c * cell, y = PAD + r * cell;
    if (s === "top") return [x, y, x + cell, y]; if (s === "right") return [x + cell, y, x + cell, y + cell];
    if (s === "bottom") return [x, y + cell, x + cell, y + cell]; return [x, y, x, y + cell];
  };
  return (
    <div className="mx-auto" style={{ maxWidth: W }}>
      <svg viewBox={`0 0 ${W} ${H}`} width="100%" role="img" aria-label="composite shape">
        {cells.map(([c, r]) => <rect key={`${c},${r}`} x={PAD + c * cell} y={PAD + r * cell} width={cell} height={cell} fill="rgba(124,58,237,0.12)" stroke="rgba(124,58,237,0.35)" strokeWidth={1} />)}
        {boundaryEdges(cells).map((e, i) => { const [x1, y1, x2, y2] = el(e); return <line key={i} x1={x1} y1={y1} x2={x2} y2={y2} stroke="#5b21b6" strokeWidth={4} strokeLinecap="round" />; })}
        {(candidates ?? []).map((c) => {
          const isWrong = wrongId === c.id;
          const stroke = isWrong ? "#C0564E" : "#7c3aed";
          if (c.orient === "h") {
            const y = PAD + c.pos * cell;
            return <g key={c.id} style={{ cursor: onPick ? "pointer" : "default" }} onClick={onPick ? () => onPick(c) : undefined}>
              <line x1={PAD - 8} y1={y} x2={PAD + gridW * cell + 8} y2={y} stroke={stroke} strokeWidth={4} strokeDasharray="8 6" />
              <line x1={PAD - 8} y1={y} x2={PAD + gridW * cell + 8} y2={y} stroke="transparent" strokeWidth={22} />
            </g>;
          }
          const x = PAD + c.pos * cell;
          return <g key={c.id} style={{ cursor: onPick ? "pointer" : "default" }} onClick={onPick ? () => onPick(c) : undefined}>
            <line x1={x} y1={PAD - 8} x2={x} y2={PAD + gridH * cell + 8} stroke={stroke} strokeWidth={4} strokeDasharray="8 6" />
            <line x1={x} y1={PAD - 8} x2={x} y2={PAD + gridH * cell + 8} stroke="transparent" strokeWidth={22} />
          </g>;
        })}
      </svg>
    </div>
  );
}

/** The decomposed shape — coloured rectangles that separate, with dim/area labels. */
// The shape stays whole — the two rectangles just get different colours so the
// split is visible in place. Each rectangle carries its own "w × h = area" label.
function Decomposed({ gridW, gridH, rects, activeIndex, showArea, lin, size, measured }: {
  gridW: number; gridH: number; rects: CRect[]; activeIndex?: number; showArea?: boolean; lin?: string; size?: number; measured?: boolean;
}) {
  const cell = cxCell(gridW, gridH, size);
  const PAD = 26, W = gridW * cell + PAD * 2, H = gridH * cell + PAD * 2;
  return (
    <div className="mx-auto" style={{ maxWidth: W }}>
      <svg viewBox={`0 0 ${W} ${H}`} width="100%" role="img" aria-label="shape split into rectangles by colour">
        {rects.map((r, i) => {
          const rx = PAD + r.x * cell, ry = PAD + r.y * cell, rw = r.w * cell, rh = r.h * cell;
          const dim = activeIndex != null && activeIndex !== i;
          const stroke = CX_STROKE[i % 3]!, fill = CX_FILL[i % 3]!;
          const cells: React.ReactNode[] = [];
          for (let cc = 0; cc < r.w; cc++) for (let rr = 0; rr < r.h; rr++) cells.push(<rect key={`${cc}-${rr}`} x={rx + cc * cell} y={ry + rr * cell} width={cell} height={cell} fill="none" stroke={stroke} strokeOpacity={0.3} strokeWidth={1} />);
          return (
            <g key={i} style={{ opacity: dim ? 0.32 : 1 }}>
              <rect x={rx} y={ry} width={rw} height={rh} rx={5} fill={fill} stroke={stroke} strokeWidth={3.5} />
              {measured ? (
                // Question mode: side lengths only, so the child works out each area.
                <>
                  <text x={rx + rw / 2} y={ry + 19} textAnchor="middle" fontSize={15} fontWeight={900} fill={stroke}>{r.w}{lin ? ` ${lin}` : ""}</text>
                  <text x={rx + 7} y={rh < 80 ? ry + rh - 9 : ry + rh / 2 + 6} textAnchor="start" fontSize={15} fontWeight={900} fill={stroke}>{r.h}{lin ? ` ${lin}` : ""}</text>
                </>
              ) : <>
              {cells}
              <rect x={rx + rw / 2 - 34} y={ry + rh / 2 - 17} width={68} height={34} rx={9} fill="#fff" stroke={stroke} strokeWidth={2} />
              <text x={rx + rw / 2} y={ry + rh / 2 - 2} textAnchor="middle" fontSize={13} fontWeight={900} fill={stroke}>{r.w} × {r.h}</text>
              <text x={rx + rw / 2} y={ry + rh / 2 + 14} textAnchor="middle" fontSize={13} fontWeight={900} fill={stroke}>{showArea ? `= ${r.w * r.h}${lin ? ` ${lin}²` : ""}` : "= ?"}</text>
              </>}
            </g>
          );
        })}
      </svg>
    </div>
  );
}

/** One candidate split rendered as two coloured pieces (for "which split works?"). */
function SplitOption({ gridW, gridH, cells, orient, pos, size }: { gridW: number; gridH: number; cells: Array<[number, number]>; orient: "h" | "v"; pos: number; size?: number }) {
  const cell = cxCell(gridW, gridH, size);
  const PAD = 8, W = gridW * cell + PAD * 2, H = gridH * cell + PAD * 2;
  const sideA = ([c, r]: [number, number]) => (orient === "h" ? r < pos : c < pos);
  return (
    <svg viewBox={`0 0 ${W} ${H}`} width="100%" role="img" aria-label="candidate split">
      {cells.map(([c, r]) => { const a = sideA([c, r]); return <rect key={`${c},${r}`} x={PAD + c * cell} y={PAD + r * cell} width={cell} height={cell} fill={a ? CX_FILL[0] : CX_FILL[1]} stroke={a ? CX_STROKE[0] : CX_STROKE[1]} strokeWidth={1.4} />; })}
      {orient === "h" ? <line x1={PAD} y1={PAD + pos * cell} x2={PAD + gridW * cell} y2={PAD + pos * cell} stroke="#2c1c07" strokeWidth={2.5} /> : <line x1={PAD + pos * cell} y1={PAD} x2={PAD + pos * cell} y2={PAD + gridH * cell} stroke="#2c1c07" strokeWidth={2.5} />}
    </svg>
  );
}

/** The whole shape with ONE candidate cut line drawn (for the chooser cards). */
function CutPreview({ gridW, gridH, cells, orient, pos, size }: { gridW: number; gridH: number; cells: Array<[number, number]>; orient: "h" | "v"; pos: number; size?: number }) {
  const cell = cxCell(gridW, gridH, size);
  const PAD = 12, W = gridW * cell + PAD * 2, H = gridH * cell + PAD * 2;
  const el = ([c, r, s]: [number, number, Side]): [number, number, number, number] => {
    const x = PAD + c * cell, y = PAD + r * cell;
    if (s === "top") return [x, y, x + cell, y]; if (s === "right") return [x + cell, y, x + cell, y + cell];
    if (s === "bottom") return [x, y + cell, x + cell, y + cell]; return [x, y, x, y + cell];
  };
  return (
    <svg viewBox={`0 0 ${W} ${H}`} width="100%" role="img" aria-label="candidate cut">
      {cells.map(([c, r]) => <rect key={`${c},${r}`} x={PAD + c * cell} y={PAD + r * cell} width={cell} height={cell} fill="rgba(124,58,237,0.12)" stroke="rgba(124,58,237,0.3)" strokeWidth={1} />)}
      {boundaryEdges(cells).map((e, i) => { const [x1, y1, x2, y2] = el(e); return <line key={i} x1={x1} y1={y1} x2={x2} y2={y2} stroke="#5b21b6" strokeWidth={3} strokeLinecap="round" />; })}
      {orient === "h"
        ? <line x1={PAD} y1={PAD + pos * cell} x2={PAD + gridW * cell} y2={PAD + pos * cell} stroke="#c026d3" strokeWidth={4} strokeDasharray="7 5" />
        : <line x1={PAD + pos * cell} y1={PAD} x2={PAD + pos * cell} y2={PAD + gridH * cell} stroke="#c026d3" strokeWidth={4} strokeDasharray="7 5" />}
    </svg>
  );
}

function SplitChooseScene({ task, onCorrect, onWrong }: { task: AreaTask; onCorrect: () => void; onWrong: (answer?: string) => void }) {
  const comp = task.composite!;
  const cells = cxUnion(comp.rects);
  const [wrong, setWrong] = useState<string | null>(null);
  const [chosen, setChosen] = useState(false);
  const pick = (c: { id: string; valid: boolean }) => {
    if (c.valid) setChosen(true);
    else { setWrong(c.id); onWrong(); window.setTimeout(() => setWrong(null), 600); }
  };
  if (chosen) {
    return (
      <Shell badge={task.badgeLabel ?? "Where to Split"} prompt={task.prompt} speakText={task.speakText ?? task.prompt}>
        <div className="rounded-[26px] border border-[rgba(214,184,108,0.4)] bg-[rgba(255,252,245,0.96)] p-3">
          <Decomposed gridW={comp.gridW} gridH={comp.gridH} rects={comp.rects} showArea lin={cxLin(task)} />
          <p className="mt-2 text-center text-sm font-black text-[#16a34a]">🎉 Two rectangles! Each one is length × width.</p>
        </div>
        <button type="button" onClick={onCorrect} className="mx-auto flex min-h-[56px] items-center justify-center rounded-[24px] border-2 border-[#16a34a] bg-[#16a34a] px-10 text-lg font-black uppercase text-white shadow-sm transition hover:-translate-y-0.5">Next →</button>
      </Shell>
    );
  }
  return (
    <Shell badge={task.badgeLabel ?? "Where to Split"} prompt={task.prompt} speakText={task.speakText ?? task.prompt}>
      <div className="grid grid-cols-3 gap-3">
        {(task.splitCandidates ?? []).map((c) => (
          <button key={c.id} type="button" onClick={() => pick(c)} className={`rounded-[22px] border-2 p-2 transition hover:-translate-y-0.5 active:scale-[0.98] ${wrong === c.id ? "border-[#C0564E] bg-[#FCE0E0]" : "border-[rgba(214,184,108,0.55)] bg-[rgba(255,252,245,0.96)]"}`}>
            <CutPreview gridW={comp.gridW} gridH={comp.gridH} cells={cells} orient={c.orient} pos={c.pos} />
          </button>
        ))}
      </div>
      <p className="text-center text-[13px] font-black text-[#a98b52]">Tap the cut that makes TWO rectangles.</p>
    </Shell>
  );
}

// The Split button is always ready: pressing it on a cut that leaves an L shape is a wrong answer
// (it used to stay disabled until the slider reached the right cut, so sliding found the answer).
function SplitDragScene({ task, onCorrect, onWrong }: { task: AreaTask; onCorrect: () => void; onWrong: (answer?: string) => void }) {
  const comp = task.composite!;
  const orient = task.dragOrient ?? "v";
  const max = orient === "h" ? comp.gridH : comp.gridW;
  const [pos, setPos] = useState(Math.max(1, Math.round(max / 2)));
  const [done, setDone] = useState(false);
  const [wrong, setWrong] = useState(false);
  const atValid = pos === task.dragValidPos;
  const split = () => {
    if (atValid) return setDone(true);
    setWrong(true);
    onWrong(areaSplitWords({ orient, pos }));
  };
  return (
    <Shell badge={task.badgeLabel ?? "Split the Shape"} prompt={task.prompt} speakText={task.speakText ?? task.prompt}>
      <div className="rounded-[26px] border border-[rgba(214,184,108,0.4)] bg-[rgba(255,252,245,0.96)] p-3">
        {done ? <Decomposed gridW={comp.gridW} gridH={comp.gridH} rects={comp.rects} showArea lin={cxLin(task)} /> : <WholeShape gridW={comp.gridW} gridH={comp.gridH} rects={comp.rects} candidates={[{ id: "d", orient, pos, valid: atValid }]} wrongId={wrong ? "d" : null} />}
      </div>
      {!done ? (
        <div className="space-y-2">
          <input type="range" min={1} max={max - 1} step={1} value={pos} onChange={(e) => { setPos(Number(e.target.value)); setWrong(false); }} className="h-2 w-full cursor-pointer appearance-none rounded-full bg-[rgba(124,58,237,0.18)] accent-[#7c3aed]" />
          <button type="button" onClick={split} className="mx-auto flex min-h-[56px] items-center justify-center rounded-[24px] border-2 border-[#5b21b6] bg-[#5b21b6] px-10 text-lg font-black uppercase text-white shadow-sm transition hover:-translate-y-0.5">Split here</button>
          {wrong ? <p className="text-center text-sm font-black text-[#C0564E]">One part is still an L shape.</p> : null}
        </div>
      ) : (
        <>
          <p className="text-center text-sm font-black text-[#16a34a]">🎉 Two rectangles! Each one is length × width.</p>
          <button type="button" onClick={onCorrect} className="mx-auto flex min-h-[56px] items-center justify-center rounded-[24px] border-2 border-[#16a34a] bg-[#16a34a] px-10 text-lg font-black uppercase text-white shadow-sm transition hover:-translate-y-0.5">Next →</button>
        </>
      )}
    </Shell>
  );
}

function SplitWorksScene({ task, onCorrect, onWrong }: { task: AreaTask; onCorrect: () => void; onWrong: (answer?: string) => void }) {
  const comp = task.composite!;
  const cells = cxUnion(comp.rects);
  const [wrong, setWrong] = useState<string | null>(null);
  return (
    <Shell badge={task.badgeLabel ?? "Which Split Works?"} prompt={task.prompt} speakText={task.speakText ?? task.prompt}>
      <div className="grid grid-cols-3 gap-3">
        {(task.splitWorksOptions ?? []).map((o) => (
          <button key={o.id} type="button" onClick={() => (o.id === task.correctSplitId ? onCorrect() : (setWrong(o.id), onWrong(areaSplitWords(o)), window.setTimeout(() => setWrong(null), 600)))} className={`rounded-[22px] border-2 p-2 transition hover:-translate-y-0.5 active:scale-[0.98] ${wrong === o.id ? "border-[#C0564E] bg-[#FCE0E0]" : "border-[rgba(214,184,108,0.55)] bg-[rgba(255,252,245,0.96)]"}`}>
            <SplitOption gridW={comp.gridW} gridH={comp.gridH} cells={cells} orient={o.orient} pos={o.pos} />
          </button>
        ))}
      </div>
      <p className="text-center text-[13px] font-black text-[#a98b52]">Pick the split where BOTH parts are rectangles.</p>
    </Shell>
  );
}

function CompositeSolveScene({ task, onCorrect, onWrong }: { task: AreaTask; onCorrect: () => void; onWrong: (answer?: string) => void }) {
  const comp = task.composite!;
  const rects = comp.rects;
  const lin = cxLin(task);
  const unit = areaUnitLabel(task);
  const aArea = rects[0]!.w * rects[0]!.h, bArea = rects[1] ? rects[1].w * rects[1].h : 0;
  const total = task.answerValue ?? aArea + bArea;
  const [phase, setPhase] = useState<"intro" | "a" | "b" | "total">("intro");
  const fig = (active?: number) => <Decomposed gridW={comp.gridW} gridH={comp.gridH} rects={rects} activeIndex={active} showArea={phase === "total"} lin={lin} measured={phase !== "total"} />;
  return (
    <Shell badge={task.badgeLabel ?? "Break & Solve"} prompt={task.prompt} speakText={task.speakText ?? task.prompt}>
      {phase === "intro" ? (
        <>
          <div className="rounded-[26px] border border-[rgba(214,184,108,0.4)] bg-[rgba(255,252,245,0.96)] p-3">
            {task.context ? <ContextLine task={task} /> : null}
            <WholeShape gridW={comp.gridW} gridH={comp.gridH} rects={rects} />
          </div>
          <button type="button" onClick={() => setPhase("a")} className="mx-auto flex min-h-[56px] items-center justify-center rounded-[24px] border-2 border-[#5b21b6] bg-[#5b21b6] px-10 text-lg font-black uppercase text-white shadow-sm transition hover:-translate-y-0.5">Break it apart →</button>
        </>
      ) : (
        <div className="grid gap-3 md:grid-cols-[minmax(0,1fr)_280px]">
          <div className="rounded-[26px] border border-[rgba(214,184,108,0.4)] bg-[rgba(255,252,245,0.96)] p-3">
            {task.context ? <ContextLine task={task} /> : null}
            {fig(phase === "a" ? 0 : phase === "b" ? 1 : undefined)}
            <p className="mt-1 text-center text-sm font-black text-[#5b21b6]">{phase === "a" ? "Area of the blue rectangle?" : phase === "b" ? "Area of the green rectangle?" : `Total = ${aArea} + ${bArea}?`}</p>
          </div>
          {phase === "a" ? <AreaKeypad key="a" answer={aArea} unit={unit} hint="Length × width of this part." onCorrect={() => setPhase("b")} onWrong={onWrong} />
            : phase === "b" ? <AreaKeypad key="b" answer={bArea} unit={unit} hint="Length × width of this part." onCorrect={() => setPhase("total")} onWrong={onWrong} />
              : <AreaKeypad key="t" answer={total} unit={unit} hint="Add the two areas." onCorrect={onCorrect} onWrong={onWrong} />}
        </div>
      )}
    </Shell>
  );
}

function CompositeTotalScene({ task, onCorrect, onWrong }: { task: AreaTask; onCorrect: () => void; onWrong: (answer?: string) => void }) {
  const typedAnswer = areaTypedTask(useLessonLevel(), task);
  const comp = task.composite!;
  const unit = areaUnitLabel(task);
  const spoken = areaUnitSpoken(task);
  const [wrong, setWrong] = useState<number | null>(null);
  return (
    <Shell badge={task.badgeLabel ?? "Total Area"} prompt={task.prompt} speakText={task.speakText ?? task.prompt}>
      <div className="rounded-[26px] border border-[rgba(214,184,108,0.4)] bg-[rgba(255,252,245,0.96)] p-3">
        {task.context ? <ContextLine task={task} /> : null}
        <Decomposed gridW={comp.gridW} gridH={comp.gridH} rects={comp.rects} lin={cxLin(task)} measured />
      </div>
      {typedAnswer ? (
        <MeasureTypedNumber label="What is the total area?" unit={areaUnitLabel(task)} answer={task.correctNumber!} onCorrect={onCorrect} onWrong={onWrong} />
      ) : (
      <div className="grid grid-cols-3 gap-3">
        {(task.options ?? []).map((n) => (
          <button key={n} type="button" onClick={() => (n === task.correctNumber ? onCorrect() : (setWrong(n), onWrong(), window.setTimeout(() => setWrong(null), 600)))} className={`relative flex min-h-[64px] items-center justify-center rounded-[22px] border-2 text-xl font-black text-[#2c1c07] shadow-sm transition hover:-translate-y-0.5 ${wrong === n ? "border-[#C0564E] bg-[#FCE0E0]" : "border-[rgba(214,184,108,0.55)] bg-[#fffaf0]"}`}>
            <span className="absolute right-1 top-1 z-10"><OptionReadAloudButton text={`${n} ${spoken}`} /></span>{n} {unit}
          </button>
        ))}
      </div>
      )}
    </Shell>
  );
}

function CompositeMistakeScene({ task, onCorrect, onWrong }: { task: AreaTask; onCorrect: () => void; onWrong: (answer?: string) => void }) {
  const comp = task.composite!;
  const [wrong, setWrong] = useState<string | null>(null);
  return (
    <Shell badge={task.badgeLabel ?? "Professor Gauge's Mistake"} prompt={task.prompt} speakText={task.speakText ?? task.prompt}>
      <div className="rounded-[26px] border border-[rgba(214,184,108,0.4)] bg-[rgba(255,252,245,0.96)] p-3">
        {task.context ? <ContextLine task={task} /> : null}
        <Decomposed gridW={comp.gridW} gridH={comp.gridH} rects={comp.rects} lin={cxLin(task)} measured />
      </div>
      {task.statement ? <div className="rounded-[18px] border border-[rgba(192,86,78,0.28)] bg-[rgba(252,224,224,0.5)] px-4 py-2 text-center text-lg font-black text-[#7c2d12]">{task.statement}</div> : null}
      <div className="grid gap-3">
        {(task.reasonOptions ?? []).map((r) => (
          <button key={r} type="button" onClick={() => (r === task.correctReason ? onCorrect() : (setWrong(r), onWrong(), window.setTimeout(() => setWrong(null), 600)))} className={`relative flex min-h-[54px] items-center justify-center rounded-[22px] border-2 px-4 text-base font-black text-[#2c1c07] shadow-sm transition hover:-translate-y-0.5 ${wrong === r ? "border-[#C0564E] bg-[#FCE0E0]" : "border-[rgba(214,184,108,0.55)] bg-[#fffaf0]"}`}>
            <span className="absolute right-2 top-2 z-10"><OptionReadAloudButton text={r} /></span>{r}
          </button>
        ))}
      </div>
    </Shell>
  );
}

function BreakIntroScene({ task, onCorrect }: { task: AreaTask; onCorrect: () => void }) {
  const comp = task.composite!;
  const rects = comp.rects;
  const aArea = rects[0]!.w * rects[0]!.h, bArea = rects[1] ? rects[1].w * rects[1].h : 0;
  return (
    <Shell badge={task.badgeLabel ?? "The Strategy"} prompt={task.prompt} speakText={task.speakText ?? task.prompt}>
      <div className="grid gap-3 md:grid-cols-2">
        <div className="rounded-[26px] border border-[rgba(214,184,108,0.4)] bg-[rgba(255,252,245,0.96)] p-3">
          <Decomposed gridW={comp.gridW} gridH={comp.gridH} rects={rects} showArea lin={cxLin(task)} />
        </div>
        <div className="rounded-[24px] border border-[rgba(214,184,108,0.45)] bg-[rgba(255,250,240,0.96)] p-4">
          <div className="mb-2 text-[12px] font-black uppercase tracking-[0.16em] text-[#a98b52]">The strategy</div>
          <p className="text-[17px] font-bold leading-snug text-[#2c1c07]">If a shape looks hard, <span className="font-black text-[#5b21b6]">break it into rectangles</span>.</p>
          <ol className="mt-2 space-y-1 text-[15px] font-semibold text-[#5a4423]">
            <li>1. Split into rectangles.</li>
            <li>2. Find each area (length × width).</li>
            <li>3. Add them: <span className="font-black text-[#7c3aed]">{aArea} + {bArea} = {aArea + bArea}</span>.</li>
          </ol>
          <div className="mt-3 rounded-[14px] border border-[rgba(214,184,108,0.5)] bg-white px-3 py-2 text-center text-[13px] font-black text-[#2c1c07]">Measure every part exactly once.</div>
        </div>
      </div>
      <button type="button" onClick={onCorrect} className="mx-auto flex min-h-[58px] items-center justify-center rounded-[24px] border-2 border-[rgba(180,120,20,0.55)] bg-[#fffaf0] px-8 text-xl font-black text-[#2c1c07] shadow-sm transition hover:-translate-y-0.5 active:scale-[0.98]">Let&apos;s solve! →</button>
    </Shell>
  );
}

export function MeasurelandsAreaCard({ task, onCorrect, onWrong, assessmentMode = false, weeklyQuiz = false }: { task: AreaTask; onCorrect: () => void; onWrong: (response?: string, correctAnswer?: string) => void; assessmentMode?: boolean; weeklyQuiz?: boolean }) {
  switch (task.scene) {
    case "breakIntro": return <BreakIntroScene task={task} onCorrect={onCorrect} />;
    case "splitChoose": return <SplitChooseScene task={task} onCorrect={onCorrect} onWrong={onWrong} />;
    case "splitDrag": return <SplitDragScene task={task} onCorrect={onCorrect} onWrong={onWrong} />;
    case "splitWorks": return <SplitWorksScene task={task} onCorrect={onCorrect} onWrong={onWrong} />;
    case "compositeSolve": return <CompositeSolveScene task={task} onCorrect={onCorrect} onWrong={onWrong} />;
    case "compositeTotal": return <CompositeTotalScene task={task} onCorrect={onCorrect} onWrong={onWrong} />;
    case "compositeMistake": return <CompositeMistakeScene task={task} onCorrect={onCorrect} onWrong={onWrong} />;
    case "predictArray": return <PredictScene task={task} onCorrect={onCorrect} onWrong={onWrong} />;
    case "formulaReveal": return <FormulaRevealScene task={task} onCorrect={onCorrect} />;
    case "formulaIntro": return <FormulaIntroScene task={task} onCorrect={onCorrect} />;
    case "calcDims": return <CalcDimsScene task={task} onCorrect={onCorrect} onWrong={onWrong} />;
    case "chooseArea": return <ChooseAreaScene task={task} onCorrect={onCorrect} onWrong={onWrong} />;
    case "mistakeDims": return <MistakeDimsScene task={task} onCorrect={onCorrect} onWrong={onWrong} />;
    case "intro": return task.arrayReveal ? <ArrayIntroScene task={task} onCorrect={onCorrect} /> : <IntroScene task={task} onCorrect={onCorrect} />;
    case "investigate": return <InvestigateScene task={task} onCorrect={onCorrect} onWrong={onWrong} />;
    case "rows": return <RowColScene task={task} dir="rows" onCorrect={onCorrect} onWrong={onWrong} />;
    case "columns": return <RowColScene task={task} dir="columns" onCorrect={onCorrect} onWrong={onWrong} />;
    case "arrayArea": return <ArrayAreaScene task={task} onCorrect={onCorrect} onWrong={onWrong} assessmentMode={assessmentMode} />;
    case "calcArea": return <CalcAreaScene task={task} onCorrect={onCorrect} onWrong={onWrong} />;
    case "spotMistake": return <SpotMistakeScene task={task} onCorrect={onCorrect} onWrong={onWrong} assessmentMode={assessmentMode} />;
    case "sameDiff": return <SameDiffScene task={task} onCorrect={onCorrect} onWrong={onWrong} />;
    case "whichPart": return <WhichPartScene task={task} onCorrect={onCorrect} onWrong={onWrong} />;
    case "cover": return <CoverScene task={task} onCorrect={onCorrect} />;
    case "countSquares": return <CountScene task={task} onCorrect={onCorrect} onWrong={onWrong} testMode={assessmentMode && !weeklyQuiz} />;
    case "compareArea": return <CompareScene task={task} onCorrect={onCorrect} onWrong={onWrong} />;
    case "orderArea": return <OrderScene task={task} onCorrect={onCorrect} onWrong={onWrong} />;
    case "sameArea": return <SameAreaScene task={task} onCorrect={onCorrect} onWrong={onWrong} />;
    default: return <BuildAreaScene task={task} onCorrect={onCorrect} onWrong={onWrong} />;
  }
}
