"use client";

import { useState } from "react";
import { Check, RotateCcw } from "lucide-react";
import { TaskHeading } from "@/components/starpath/StarpathShapeTaskCard";
import { getL2Shape, l2ShapeSvg } from "@/data/activities/starpath/level2/l2-shapes";
import { getL3Object, l3ObjectSvg, type L3ObjectId } from "@/data/activities/starpath/level3/l3-objects";
import type { PracticeTask } from "@/data/activities/year1/practice-task";
import { compareChoiceWords, compositeAnswerWords, cubeViews, isCompositeSolution, partShapeReason, partsWords, type CompositePlacement } from "@/data/activities/starpath/level4/composite";
import { HIT_PAD } from "@/data/activities/starpath/level4/composite-figures";

const SOLID_IDS = new Set(["cube", "cylinder", "cone", "sphere", "prism"]);

type Task = Extract<PracticeTask, { kind: "starpathComposite" }>;
type Figure = NonNullable<Task["figure"]>;
const cellKey = (cell: { r: number; c: number }) => `${cell.r}:${cell.c}`;

const STYLE = (
  <style>{`
    .l4-stage{background:radial-gradient(120% 90% at 50% 2%, #2a2a6e 0%, #16123f 45%, #0b0a24 100%);box-shadow:0 14px 34px -16px rgba(10,8,40,.6), inset 0 0 0 1px rgba(148,163,255,.14);}
    @keyframes l4-shake{0%,100%{transform:translateX(0)}25%{transform:translateX(-4px)}75%{transform:translateX(4px)}}
    .l4-shake{animation:l4-shake .34s ease-in-out;}
    @media (prefers-reduced-motion: reduce){.l4-shake{animation:none;}}
  `}</style>
);

function Svg({ svg, className, style }: { svg: string; className?: string; style?: React.CSSProperties }) {
  return <span className={className} style={style} aria-hidden="true" dangerouslySetInnerHTML={{ __html: svg }} />;
}
function shapeIcon(shape: string, size = 34) {
  if (SOLID_IDS.has(shape)) return l3ObjectSvg(getL3Object(shape as L3ObjectId), { size });
  return l2ShapeSvg(getL2Shape(shape), { size });
}

// ── Figure build: place familiar shapes into a composite silhouette ────────────
type Part = Figure["parts"][number];
type OnWrong = (answer?: string, correctAnswer?: string, explanation?: string) => void;
const area = (part: Part) => part.hit.w * part.hit.h;

/**
 * The box a chosen shape fills in a part's place: the whole place for a triangle or a long rectangle, a
 * centred square for a square or a circle, and a long-and-short box for a rectangle in a square place, so it
 * never passes for a square.
 */
function chosenShapeBox(shape: string, part: Part) {
  const [x, y, w, h] = [part.hit.x + HIT_PAD, part.hit.y + HIT_PAD, part.hit.w - 2 * HIT_PAD, part.hit.h - 2 * HIT_PAD];
  const side = Math.min(w, h);
  const fit = (bw: number, bh: number) => ({ x: x + (w - bw) / 2, y: y + (h - bh) / 2, w: bw, h: bh });
  if (shape === "square" || shape === "circle") return fit(side, side);
  const squarePlace = Math.abs(w - h) < side * 0.25;
  if (shape === "rectangle" && squarePlace) return w >= h ? fit(w, h * 0.6) : fit(w * 0.6, h);
  return fit(w, h);
}

/** The shape the child chose, in its palette colour, filling its box in the part's place. */
function chosenShapeSvg(shape: string, part: Part): string {
  const { x, y, w, h } = chosenShapeBox(shape, part);
  const paint = `fill="${getL2Shape(shape).colour}" stroke="#312e81" stroke-width="3" stroke-linejoin="round"`;
  if (shape === "circle") return `<circle cx="${x + w / 2}" cy="${y + h / 2}" r="${w / 2}" ${paint}/>`;
  if (shape === "triangle") return `<path d="M${x + w / 2} ${y} L${x + w} ${y + h} L${x} ${y + h} Z" ${paint}/>`;
  return `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="3" ${paint}/>`;
}

/**
 * What the wrong-answer sheet says about a build: the child's shapes and the right ones for the same parts,
 * and why each part given the wrong shape needs its own.
 */
function wrongBuild(parts: Array<{ part: Part; chosen: string }>): [string, string, string] {
  return [
    partsWords(parts.map(({ part, chosen }) => ({ label: part.label, shape: chosen }))),
    partsWords(parts.map(({ part }) => part)),
    parts.filter(({ part, chosen }) => chosen !== part.shape).map(({ part }) => partShapeReason(part.label, part.shape)).join(" "),
  ];
}

function FigureBuild({ task, onCorrect, onWrong }: { task: Task; onCorrect: (response?: string) => void; onWrong: OnWrong }) {
  const fig = task.figure as Figure;
  const palette = task.buildPalette ?? ["triangle", "square", "rectangle", "circle"];
  const [selected, setSelected] = useState(palette[0]!);
  // Each part's shape once placed. A lesson places only the right shape; a quiz build places whatever is chosen.
  const [chosen, setChosen] = useState<Record<string, string>>({});
  const [wrongId, setWrongId] = useState<string | null>(null);
  const [settled, setSettled] = useState(false);
  const [vbX, vbY, vbW, vbH] = fig.viewBox.split(/\s+/).map(Number) as [number, number, number, number];
  const aspect = vbW / vbH;
  const boxStyle: React.CSSProperties = aspect > 0.85 ? { width: "84%", aspectRatio: `${vbW} / ${vbH}` } : { height: "82%", aspectRatio: `${vbW} / ${vbH}` };
  const placedCount = fig.parts.filter((p) => chosen[p.id]).length;
  const brief = task.partBrief;
  // A quiz build from the brief alone: one outline round the object, no part outlined, checked once at the end.
  const briefOnly = brief ? task.briefOnly : undefined;
  const partSvg = (part: Part) => {
    if (!chosen[part.id]) return briefOnly ? "" : part.ghost;
    return briefOnly ? chosenShapeSvg(chosen[part.id]!, part) : part.solid;
  };
  const outline = briefOnly ? `<path d="${briefOnly.outline}" fill="#8b93e6" fill-opacity="0.14" stroke="#a5b4fc" stroke-width="2.5" stroke-linejoin="round"/>` : "";
  const modelSvg = `<svg viewBox="${fig.viewBox}" overflow="visible" xmlns="http://www.w3.org/2000/svg">${outline}${fig.parts.map(partSvg).join("")}</svg>`;

  function place(part: Part) {
    if (settled || chosen[part.id]) return;
    if (briefOnly) {
      setChosen({ ...chosen, [part.id]: selected });
      return;
    }
    if (selected !== part.shape) {
      setWrongId(part.id);
      setTimeout(() => setWrongId((v) => (v === part.id ? null : v)), 400);
      setSettled(true);
      onWrong(...wrongBuild([{ part, chosen: selected }]));
      return;
    }
    const next = { ...chosen, [part.id]: selected };
    setChosen(next);
    if (fig.parts.every((p) => next[p.id])) {
      setSettled(true);
      onCorrect(JSON.stringify(next));
    }
  }
  /**
   * The socket a tap means. Sockets can overlap (a door on a wall, a nose on a head): of the empty sockets
   * under the tap, the one the chosen shape fits, else the smallest. A key press means the focused socket.
   */
  function socketAt(event: React.MouseEvent<HTMLButtonElement>, tapped: Part): Part {
    const frame = event.currentTarget.parentElement?.getBoundingClientRect();
    if (!frame || event.detail === 0) return tapped;
    const x = vbX + ((event.clientX - frame.left) / frame.width) * vbW;
    const y = vbY + ((event.clientY - frame.top) / frame.height) * vbH;
    const under = fig.parts.filter((part) => !chosen[part.id] && x >= part.hit.x && x <= part.hit.x + part.hit.w && y >= part.hit.y && y <= part.hit.y + part.hit.h);
    return under.find((part) => part.shape === selected) ?? [...under].sort((a, b) => area(a) - area(b))[0] ?? tapped;
  }
  function takeOff(part: Part) {
    if (settled) return;
    setChosen(Object.fromEntries(Object.entries(chosen).filter(([id]) => id !== part.id)));
  }
  function check() {
    if (settled || placedCount < fig.parts.length) return;
    setSettled(true);
    // The whole build is the answer, so the review can set it beside the whole right build.
    if (fig.parts.every((part) => chosen[part.id] === part.shape)) onCorrect(JSON.stringify(chosen));
    else onWrong(...wrongBuild(fig.parts.map((part) => ({ part, chosen: chosen[part.id]! }))));
  }

  const paletteRow = (
    <div className="mx-auto flex max-w-lg flex-wrap justify-center gap-2.5">
      {palette.map((shape) => (
        <button
          type="button"
          key={shape}
          onClick={() => setSelected(shape)}
          className={["flex flex-col items-center gap-1 rounded-2xl border-2 bg-white px-3 py-2 shadow-sm transition [&>span>svg]:h-9 [&>span>svg]:w-9", selected === shape ? "border-violet-600 bg-violet-50 ring-4 ring-violet-200" : "border-violet-200 hover:-translate-y-0.5 hover:border-cyan-400"].join(" ")}
        >
          <Svg svg={shapeIcon(shape)} />
          <span className="text-[11px] font-black capitalize text-indigo-950">{shape}</span>
        </button>
      ))}
    </div>
  );
  const at = (point: { x: number; y: number }) => ({ left: `${((point.x - vbX) / vbW) * 100}%`, top: `${((point.y - vbY) / vbH) * 100}%` });
  const boxAt = (box: Part["hit"]) => ({ ...at(box), width: `${(box.w / vbW) * 100}%`, height: `${(box.h / vbH) * 100}%` });
  const stage = (
    <div className={`l4-stage mx-auto flex aspect-square w-full ${briefOnly ? "max-w-[18rem]" : "max-w-sm"} items-center justify-center overflow-hidden rounded-3xl p-4`}>
      <div className="relative" style={boxStyle}>
        <Svg svg={modelSvg} className="pointer-events-none block h-full w-full [&>svg]:h-full [&>svg]:w-full" style={{ filter: "drop-shadow(0 8px 10px rgba(0,0,0,.42))" }} />
        {/* In a quiz build a placed shape can be taken off again; smaller parts sit on top, so a door on a wall stays
            reachable. The buttons draw nothing (no hover, tap or focus box), so nothing hints at a part's true shape
            before Check. */}
        {briefOnly
          ? fig.parts.filter((part) => chosen[part.id]).sort((a, b) => area(b) - area(a)).map((part) => (
              <button
                type="button"
                key={part.id}
                onClick={() => takeOff(part)}
                disabled={settled}
                aria-label={`Take the ${chosen[part.id]} off part ${brief!.findIndex((line) => line.partId === part.id) + 1}, ${part.label}`}
                style={boxAt(chosenShapeBox(chosen[part.id]!, part))}
                className="absolute cursor-pointer outline-none [-webkit-tap-highlight-color:transparent]"
              />
            ))
          : null}
        {/* A quiz build marks each part with its number; a lesson's glowing sockets show each part, named in the brief. */}
        {briefOnly && brief
          ? brief.filter((line) => !chosen[line.partId]).map((line) => {
              const part = fig.parts.find((candidate) => candidate.id === line.partId)!;
              const number = brief.indexOf(line) + 1;
              // The number itself is the button, so parts whose boxes overlap (a door on a wall) are never mixed up.
              return (
                <button
                  type="button"
                  key={part.id}
                  onClick={() => place(part)}
                  aria-label={`Part ${number}, ${part.label}`}
                  style={at(line.at)}
                  className={["absolute flex h-7 w-7 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border-2 border-white text-sm font-black text-indigo-950 shadow-md transition", wrongId === part.id ? "l4-shake bg-rose-300" : "bg-cyan-300 hover:scale-110"].join(" ")}
                >
                  {number}
                </button>
              );
            })
          : fig.parts.filter((part) => !chosen[part.id]).map((part) => (
              <button
                type="button"
                key={part.id}
                onClick={(event) => place(socketAt(event, part))}
                aria-label={`${part.label} — needs a ${part.shape}`}
                style={boxAt(part.hit)}
                className={["absolute rounded-lg transition", wrongId === part.id ? "l4-shake bg-rose-400/30" : "hover:bg-cyan-300/20"].join(" ")}
              />
            ))}
      </div>
    </div>
  );
  const counter = <p className="text-center text-xs font-semibold text-slate-500">{placedCount}/{fig.parts.length} shapes placed</p>;

  if (brief) {
    return (
      <div className="space-y-4">
        <TaskHeading prompt={task.prompt} speech={task.speakText} />
        <div className="grid items-start gap-4 md:grid-cols-2">
          <div className="space-y-3">
            <div className="rounded-2xl border-2 border-cyan-200 bg-cyan-50 p-3 text-indigo-950">
              <p className="mb-1.5 text-xs font-black uppercase tracking-[0.16em] text-cyan-800">Brief: {fig.name}</p>
              <ol className="space-y-1 text-sm font-bold">
                {brief.map((line, index) => (
                  <li key={line.partId} className="flex gap-2">
                    {briefOnly ? <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-cyan-300 text-xs font-black">{index + 1}</span> : null}
                    <span><span className="font-black">{fig.parts.find((part) => part.id === line.partId)?.label}:</span> {line.clue}</span>
                  </li>
                ))}
              </ol>
            </div>
            <p className="text-center text-sm font-bold text-slate-500">
              {briefOnly ? "Pick a shape, then tap a number to place it there. Tap a placed shape to take it off." : "Pick a shape, then tap the glowing socket of the part it makes."}
            </p>
            {paletteRow}
          </div>
          <div className="space-y-2">
            {stage}
            {briefOnly ? (
              <div className="flex items-center justify-center gap-4">
                {counter}
                <button type="button" onClick={check} disabled={settled || placedCount < fig.parts.length} className="flex h-11 items-center gap-2 rounded-2xl bg-emerald-600 px-6 font-black text-white shadow-md transition hover:bg-emerald-700 active:scale-95 disabled:opacity-40">
                  <Check className="h-5 w-5" /> Check
                </button>
              </div>
            ) : counter}
          </div>
        </div>
        {STYLE}
      </div>
    );
  }
  // The shapes sit beside the sockets, so the build and the quiz's Next (under its "Answer recorded" bar) fit an iPad screen.
  return (
    <div className="space-y-4">
      <TaskHeading prompt={task.prompt} speech={task.speakText} />
      <div className="grid items-center gap-4 md:grid-cols-2">
        <div className="space-y-3">
          <p className="mx-auto max-w-md text-center text-sm font-bold text-slate-500">Pick a shape, then tap the glowing socket it matches.</p>
          {paletteRow}
        </div>
        <div className="space-y-2">{stage}{counter}</div>
      </div>
      {STYLE}
    </div>
  );
}

// ── Figure scan: name the familiar shapes that make the figure ─────────────────
function FigureScan({ task, onCorrect, onWrong }: { task: Task; onCorrect: (response?: string) => void; onWrong: (a?: string) => void }) {
  const [wrongId, setWrongId] = useState<string | null>(null);
  // The choice stays marked once made, so a quiz shows what was answered.
  const [picked, setPicked] = useState<string | null>(null);
  const [settled, setSettled] = useState(false);
  function choose(id: string) {
    if (settled) return;
    setPicked(id);
    if (id === task.correctOptionId) {
      setSettled(true);
      onCorrect(id);
    } else {
      setWrongId(id);
      setTimeout(() => setWrongId((v) => (v === id ? null : v)), 400);
      setSettled(true);
      onWrong(id);
    }
  }
  return (
    <div className="space-y-4">
      <TaskHeading prompt={task.prompt} speech={task.speakText} />
      {/* The choices sit beside the picture, so the quiz's Next (under its "Answer recorded" bar) fits an iPad screen. */}
      <div className="grid items-center gap-4 md:grid-cols-2">
        <div className="l4-stage mx-auto flex aspect-square w-full max-w-xs items-center justify-center rounded-3xl p-5">
          <Svg svg={task.figureSvg ?? ""} className="block h-[86%] w-[86%] [&>svg]:h-full [&>svg]:w-full" />
        </div>
        <div className="mx-auto grid w-full max-w-md gap-2.5">
          {(task.options ?? []).map((option) => (
            <button
              type="button"
              key={option.id}
              onClick={() => choose(option.id)}
              className={["rounded-2xl border-2 px-4 py-3 text-center text-base font-black capitalize transition", wrongId === option.id ? "l4-shake border-rose-400 bg-rose-50 text-rose-900" : picked === option.id ? "border-violet-600 bg-violet-50 text-indigo-950 ring-4 ring-violet-200" : "border-violet-200 bg-white text-indigo-950 hover:-translate-y-0.5 hover:border-cyan-400"].join(" ")}
            >
              {option.label}
            </button>
          ))}
        </div>
      </div>
      {STYLE}
    </div>
  );
}

// ── Figure compare: pick the complete build, then the reason ───────────────────
function FigureCompare({ task, onCorrect, onWrong }: { task: Task; onCorrect: (response?: string) => void; onWrong: OnWrong }) {
  const [choice, setChoice] = useState("");
  const [reason, setReason] = useState("");
  const [settled, setSettled] = useState(false);
  function submit() {
    if (settled) return;
    setSettled(true);
    if (choice === task.correctOptionId && reason === task.correctReasonId) onCorrect(JSON.stringify({ choice, reason }));
    else onWrong(compareChoiceWords(task, choice, reason), compositeAnswerWords(task) ?? undefined);
  }
  return (
    <div className="space-y-4">
      <TaskHeading prompt={task.prompt} speech={task.speakText} />
      {task.evidenceClues?.length ? (
        <ul className="mx-auto grid max-w-xl gap-2 rounded-2xl border-2 border-cyan-200 bg-cyan-50 p-4 text-sm font-bold text-indigo-950 sm:grid-cols-2">
          {task.evidenceClues.map((clue) => <li key={clue}>• {clue}</li>)}
        </ul>
      ) : null}
      {/* Two builds side by side on every screen (the sheet calls them left and right), sized so the reasons,
          Check and the next step stay on an iPad screen. */}
      <div className="mx-auto grid max-w-sm grid-cols-2 gap-3">
        {(task.figureOptions ?? []).map((option) => (
          <button
            type="button"
            key={option.id}
            onClick={() => !settled && setChoice(option.id)}
            className={["l4-stage flex aspect-square items-center justify-center rounded-3xl p-4 transition", choice === option.id ? "outline outline-4 outline-offset-2 outline-violet-500" : "opacity-90 hover:opacity-100"].join(" ")}
          >
            <Svg svg={option.svg} className="block h-[84%] w-[84%] [&>svg]:h-full [&>svg]:w-full" />
          </button>
        ))}
      </div>
      <div className="mx-auto grid max-w-xl gap-2">
        {(task.reasonOptions ?? []).map((option) => (
          <button
            type="button"
            key={option.id}
            onClick={() => !settled && setReason(option.id)}
            className={["rounded-2xl border-2 px-3 py-2.5 text-left text-sm font-semibold transition", reason === option.id ? "border-cyan-500 bg-cyan-50 text-cyan-950" : "border-slate-200 bg-white text-slate-700 hover:border-cyan-300"].join(" ")}
          >
            {option.label}
          </button>
        ))}
      </div>
      <div className="flex justify-center">
        <button type="button" onClick={submit} disabled={settled || !choice || !reason} className="flex h-12 items-center gap-2 rounded-2xl bg-emerald-600 px-7 font-black text-white shadow-md transition hover:bg-emerald-700 active:scale-95 disabled:opacity-40">
          <Check className="h-5 w-5" /> Check
        </button>
      </div>
      {STYLE}
    </div>
  );
}

// ── Legacy cube board (Week 2 solid / views / hidden) ──────────────────────────
function cubeStack(height: number, size = 42) {
  const unit = 12;
  const parts: string[] = [];
  for (let i = 0; i < height; i += 1) {
    const y = 42 - (i + 1) * unit;
    parts.push(`<path d="M14 ${y + 4} L24 ${y} L34 ${y + 4} L24 ${y + 8} Z" fill="#c4b5fd" stroke="#4c1d95" stroke-width="1.4"/><path d="M14 ${y + 4} V${y + 4 + unit} L24 ${y + 8 + unit} V${y + 8} Z" fill="#8b5cf6" stroke="#4c1d95" stroke-width="1.4"/><path d="M34 ${y + 4} V${y + 4 + unit} L24 ${y + 8 + unit} V${y + 8} Z" fill="#6d28d9" stroke="#4c1d95" stroke-width="1.4"/>`);
  }
  return `<svg viewBox="0 0 48 48" width="${size}" height="${size}" xmlns="http://www.w3.org/2000/svg">${parts.join("")}</svg>`;
}
/** The child's build in the words of the three views ("Front 1 · 3 · 1, side 2 · 1, top 4 cells"), never as board codes. */
function describeBuild(placements: CompositePlacement[]) {
  if (!placements.length) return "No stacks placed";
  const views = cubeViews(placements);
  return `Front ${views.front.join(" · ")}, side ${views.side.join(" · ")}, top ${views.top} cell${views.top === 1 ? "" : "s"}`;
}
const stackHeightOf = (pieceId: string) => Number(pieceId.split("-")[1] ?? 1);

function LegacyBoard({ task, onCorrect, onWrong }: { task: Task; onCorrect: (response?: string) => void; onWrong: (a?: string) => void }) {
  const [selected, setSelected] = useState(task.palette?.[0]?.id ?? "");
  const [placements, setPlacements] = useState<CompositePlacement[]>(task.fixedCells ?? []);
  const [settled, setSettled] = useState(false);
  const cols = task.cols ?? 4;
  const rows = task.rows ?? 3;
  const occupied = new Map(placements.map((item) => [cellKey(item), item]));
  function place(r: number, c: number) {
    if (settled) return;
    const k = `${r}:${c}`;
    setPlacements((cur) => (cur.some((item) => cellKey(item) === k) ? cur.filter((item) => cellKey(item) !== k) : [...cur, { r, c, pieceId: selected }]));
  }
  function submit() {
    if (settled) return;
    setSettled(true);
    if (isCompositeSolution(task, placements)) onCorrect(JSON.stringify(placements));
    else onWrong(describeBuild(placements));
  }
  return (
    <div className="space-y-4">
      <TaskHeading prompt={task.prompt} speech={task.speakText} />
      {/* A view board puts the views and stack choices beside the board, so the board and Check stay on an iPad screen. */}
      <div className={task.viewLabels ? "grid items-center gap-4 lg:grid-cols-2" : "space-y-4"}>
      <div className="space-y-4">
      <div className="mx-auto max-w-md rounded-2xl border border-cyan-300/40 bg-cyan-50/80 px-3 py-2 text-center text-sm font-bold text-cyan-950">{task.designBrief}</div>
      {task.viewLabels ? (
        <div className="mx-auto grid max-w-md grid-cols-3 gap-2 text-center text-xs font-black">
          <div className="rounded-xl border border-violet-300 bg-violet-50 px-2 py-2 text-violet-900">Front <span className="font-bold opacity-70">(left → right)</span><br /><span className="text-sm">{task.viewLabels.front.join(" · ")}</span></div>
          <div className="rounded-xl border border-cyan-300 bg-cyan-50 px-2 py-2 text-cyan-900">Side <span className="font-bold opacity-70">(front → back)</span><br /><span className="text-sm">{task.viewLabels.side.join(" · ")}</span></div>
          <div className="rounded-xl border border-amber-300 bg-amber-50 px-2 py-2 text-amber-900">Top<br /><span className="text-sm">{task.viewLabels.top} cells</span></div>
        </div>
      ) : null}
      <div className="mx-auto flex max-w-lg flex-wrap justify-center gap-2.5">
        {(task.palette ?? []).map((piece) => (
          <button type="button" key={piece.id} onClick={() => setSelected(piece.id)} className={["flex flex-col items-center gap-1 rounded-2xl border-2 bg-white px-3 py-2 [&>span>svg]:h-11 [&>span>svg]:w-11", selected === piece.id ? "border-violet-600 bg-violet-50 ring-4 ring-violet-200" : "border-violet-200"].join(" ")}>
            <Svg svg={cubeStack(stackHeightOf(piece.id))} />
            <span className="text-sm font-black text-indigo-950">{piece.label}</span>
          </button>
        ))}
      </div>
      </div>
      <div className="space-y-4">
      <div className="l4-stage mx-auto w-full max-w-md rounded-3xl p-4">
        {/* The board is seen from above: the back row is at the top and the front (where the front camera looks from) at the bottom. */}
        {task.viewLabels ? <p className="mb-1.5 text-center text-xs font-black uppercase tracking-[0.2em] text-indigo-200">Back</p> : null}
        <div className="mx-auto grid gap-1.5" style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}>
          {Array.from({ length: rows * cols }, (_, index) => {
            const r = Math.floor(index / cols);
            const c = index % cols;
            const item = occupied.get(`${r}:${c}`);
            return (
              <button type="button" key={`${r}:${c}`} onClick={() => place(r, c)} aria-label={`Row ${r + 1}, column ${c + 1}`} className={["relative flex aspect-square items-center justify-center rounded-xl border-2 transition [&>span>svg]:h-[86%] [&>span>svg]:w-[86%]", item ? "border-transparent bg-white/5" : "border-white/10 bg-white/[0.03] hover:border-cyan-300/50"].join(" ")}>
                {item ? <Svg svg={cubeStack(stackHeightOf(item.pieceId))} /> : null}
                {/* The stack's height, so 1, 2 and 3 cubes high are told apart at a glance. */}
                {item && task.viewLabels ? <span className="absolute right-1 top-1 flex h-6 min-w-6 items-center justify-center rounded-full bg-white px-1 text-sm font-black text-indigo-950 shadow">{stackHeightOf(item.pieceId)}</span> : null}
              </button>
            );
          })}
        </div>
        {task.viewLabels ? (
          <div className="mt-2 rounded-lg bg-amber-300 py-1 text-center text-xs font-black uppercase tracking-[0.2em] text-indigo-950">Front · the front camera looks from here</div>
        ) : null}
      </div>
      <div className="flex justify-center gap-2.5">
        <button type="button" onClick={() => setPlacements(task.fixedCells ?? [])} disabled={settled} title="Reset" aria-label="Reset" className="flex h-12 w-12 items-center justify-center rounded-2xl border-2 border-slate-200 bg-white text-slate-600 disabled:opacity-40"><RotateCcw className="h-5 w-5" /></button>
        <button type="button" onClick={submit} disabled={settled || !placements.length} className="flex h-12 items-center gap-2 rounded-2xl bg-emerald-600 px-7 font-black text-white shadow-md hover:bg-emerald-700 disabled:opacity-40"><Check className="h-5 w-5" /> Check</button>
      </div>
      </div>
      </div>
      {STYLE}
    </div>
  );
}

export default function StarpathCompositeCard({ task, onCorrect, onWrong }: { task: Task; onCorrect: (response?: string) => void; onWrong: OnWrong }) {
  if (task.figure) return <FigureBuild task={task} onCorrect={onCorrect} onWrong={onWrong} />;
  if (task.figureOptions?.length) return <FigureCompare task={task} onCorrect={onCorrect} onWrong={onWrong} />;
  if (task.figureSvg) return <FigureScan task={task} onCorrect={onCorrect} onWrong={onWrong} />;
  return <LegacyBoard task={task} onCorrect={onCorrect} onWrong={onWrong} />;
}
