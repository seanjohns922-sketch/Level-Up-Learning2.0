"use client";

import { useMemo, useState } from "react";
import ReadAloudBtn from "@/components/ReadAloudBtn";
import OptionReadAloudButton from "@/components/OptionReadAloudButton";
import { MeasureTypedNumber } from "@/components/measurelands/MeasureTypedNumber";
import { ParkMissionPicture } from "@/components/measurelands/ParkMissionPicture";
import { typedQuantityWords } from "@/lib/typed-answers";
import { useLessonLevel } from "@/lib/level1-look";
import { MEASURELANDS_L4_HANDS_ON_LEVEL, perimeterOnceTypedTask, TYPED_PERIMETER_LEVELS } from "@/lib/measurelands-level4-6-hands-on";
import type { PracticeTask } from "@/data/activities/year1/practice-task";

type SurveyorTask = Extract<PracticeTask, { kind: "perimeterCalc" }>;
/** A wrong answer, with the right answer and the reason when the card knows them better than the task does. */
type SurveyorWrong = (response?: string, correctAnswer?: string, explanation?: string) => void;

const THEME: Record<string, { fillHi: string; fillLo: string; icon: string }> = {
  garden: { fillHi: "#A7D98A", fillLo: "#77B85C", icon: "🌿" },
  paddock: { fillHi: "#CBE59A", fillLo: "#A6C86A", icon: "🐄" },
  playground: { fillHi: "#F3D9A6", fillLo: "#E0B975", icon: "🛝" },
  pool: { fillHi: "#8FD3F4", fillLo: "#4FA9DC", icon: "🏊" },
  park: { fillHi: "#9FD98F", fillLo: "#6FB35C", icon: "🌳" },
};

// The centre icon must match the LABEL, not just the theme — a "basketball
// court" on a playground-themed patch must not show a slide. Keyed by shapeName;
// falls back to the theme icon for any unmapped name.
const NAME_ICON: Record<string, string> = {
  garden: "🌿",
  "garden bed": "🌿",
  "vegetable patch": "🥕",
  "flower bed": "🌷",
  playground: "🛝",
  "basketball court": "🏀",
  sandpit: "🏖️",
  "cricket pitch": "🏏",
  paddock: "🐄",
  "dog park": "🐕",
  "swimming pool": "🏊",
  "fish pond": "🐟",
  "animal enclosure": "🦒",
  "picnic rug": "🧺",
  park: "🌳",
  pool: "🏊",
  // Level 5 survey contexts
  "farm field": "🚜",
  "sports field": "🏟️",
  "school field": "🏟️",
  "vegetable garden": "🥕",
  "castle wall": "🏰",
  "walking track": "🥾",
  "animal pen": "🐑",
};
const FENCE = "#7A5325";
const FENCE_HI = "#9E7038";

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

// Side labels are pills this size, kept this far off the fence and from each other.
const LABEL_W = 46;
const LABEL_H = 24;
const LABEL_CLEARANCE = 9;
const LABEL_GAP = 4;

/** How far a laid ruler runs past the end of its side, in the shape's units, so its last number is never the answer. */
const RULER_OVERRUN = 1.4;
/** A laid ruler's thickness and its gap from the fence, in drawing units. */
const RULER_DEPTH = 32;
const RULER_GAP = 6;
/**
 * Where a ruler laid on a side starts and which way it reads. It starts at the side's first corner, except
 * on a side drawn right to left (the top of a shape), where it starts at the left corner so it reads 0, 1, 2 …
 * from left to right like a real ruler.
 */
function rulerRun(edge: { a: [number, number]; b: [number, number]; ux: number; uy: number }) {
  const backwards = Math.abs(edge.ux) > Math.abs(edge.uy) && edge.ux < 0;
  return backwards ? { start: edge.b, ux: -edge.ux, uy: -edge.uy } : { start: edge.a, ux: edge.ux, uy: edge.uy };
}

/**
 * Labels drawn `labelScale` times their usual size; with `rulers`, the view also holds a ruler laid along
 * any side, and the shape fills the whole `maxW` by `maxH` (the view grows around it for the labels).
 */
function useGeometry(poly: Array<[number, number]>, maxW = 300, maxH = 210, { labelScale = 1, rulers = false }: { labelScale?: number; rulers?: boolean } = {}) {
  return useMemo(() => {
    const labelW = LABEL_W * labelScale, labelH = LABEL_H * labelScale;
    const xs = poly.map((p) => p[0]);
    const ys = poly.map((p) => p[1]);
    const minX = Math.min(...xs), maxX = Math.max(...xs), minY = Math.min(...ys), maxY = Math.max(...ys);
    const w = maxX - minX || 1, h = maxY - minY || 1;
    const pad = rulers ? 0 : 40;
    const scale = Math.min((maxW - 2 * pad) / w, (maxH - 2 * pad) / h);
    const toPx = ([x, y]: [number, number]): [number, number] => [pad + (x - minX) * scale, pad + (maxY - y) * scale];
    const pts = poly.map(toPx);
    // Point-in-polygon (ray cast) so labels sit on the TRUE outward side of each
    // edge — works for concave (L / step) shapes, unlike a centroid offset.
    const inside = (px: number, py: number) => {
      let hit = false;
      for (let i = 0, j = pts.length - 1; i < pts.length; j = i, i += 1) {
        const xi = pts[i]![0], yi = pts[i]![1], xj = pts[j]![0], yj = pts[j]![1];
        if ((yi > py) !== (yj > py) && px < ((xj - xi) * (py - yi)) / (yj - yi) + xi) hit = !hit;
      }
      return hit;
    };
    const edges = pts.map((a, i) => {
      const b = pts[(i + 1) % pts.length]!;
      const mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2;
      const ex = b[0] - a[0], ey = b[1] - a[1];
      const len = Math.hypot(ex, ey) || 1;
      const ux = ex / len, uy = ey / len;
      let nx = -uy, ny = ux; // perpendicular
      if (inside(mx + nx * 3, my + ny * 3)) { nx = -nx; ny = -ny; } // flip to point outward
      // Clear the fence by the label's own half-size in that direction (wider beside upright sides).
      const reach = Math.abs(nx) * labelW / 2 + Math.abs(ny) * labelH / 2 + LABEL_CLEARANCE;
      return { a, b, mx, my, ux, uy, nx, ny, len, ox: mx + nx * reach, oy: my + ny * reach };
    });
    // Labels on the two sides of an inner (L or step) corner meet in the notch. Slide each
    // along its own side, away from the corner the two sides share (or, for sides that do
    // not meet, away from the other label), until the labels no longer overlap. A label
    // never slides further than just past the end of its own side.
    const slid = edges.map(() => 0);
    for (let iter = 0; iter < 6; iter += 1) {
      let moved = false;
      for (let i = 0; i < edges.length; i += 1) {
        for (let j = i + 1; j < edges.length; j += 1) {
          const first = edges[i]!, second = edges[j]!;
          const dx = second.ox - first.ox, dy = second.oy - first.oy;
          const overlapX = labelW + LABEL_GAP - Math.abs(dx);
          const overlapY = labelH + LABEL_GAP - Math.abs(dy);
          if (overlapX <= 0 || overlapY <= 0) continue;
          // Side i ends where side i + 1 starts; the last side ends where side 0 starts.
          const firstEndsAtSecond = j === i + 1;
          const secondEndsAtFirst = i === 0 && j === edges.length - 1;
          const parallel = Math.abs(first.ux * second.ux + first.uy * second.uy) > 0.5;
          for (const [index, edge, away] of [[i, first, -1], [j, second, 1]] as const) {
            const along = firstEndsAtSecond ? away : secondEndsAtFirst ? -away : Math.sign(away * (dx * edge.ux + dy * edge.uy)) || away;
            const need = (Math.abs(edge.ux) > Math.abs(edge.uy) ? overlapX : overlapY) / (parallel ? 2 : 1);
            const slide = Math.max(0, Math.min(need, edge.len / 2 + labelW / 2 - slid[index]!));
            slid[index] = slid[index]! + slide;
            edge.ox += edge.ux * along * slide;
            edge.oy += edge.uy * along * slide;
            if (slide > 0) moved = true;
          }
        }
      }
      if (!moved) break;
    }
    // Grow the view to hold every label (and every place a ruler can lie), so none is clipped at the card edge.
    const rulerCorners = rulers
      ? edges.flatMap((e) => {
          const { start, ux, uy } = rulerRun(e);
          const run = e.len + RULER_OVERRUN * scale;
          const out = RULER_GAP + RULER_DEPTH;
          return [[start[0] + e.nx * out, start[1] + e.ny * out], [start[0] + ux * run + e.nx * out, start[1] + uy * run + e.ny * out], [start[0] + ux * run, start[1] + uy * run]];
        })
      : [];
    const extentX = [...edges.flatMap((e) => [e.ox - labelW / 2 - 2, e.ox + labelW / 2 + 2]), ...rulerCorners.map((p) => p[0]!)];
    const extentY = [...edges.flatMap((e) => [e.oy - labelH / 2 - 2, e.oy + labelH / 2 + 2]), ...rulerCorners.map((p) => p[1]!)];
    const left = Math.min(0, ...extentX);
    const top = Math.min(0, ...extentY);
    const right = Math.max(pad * 2 + w * scale, ...extentX);
    const bottom = Math.max(pad * 2 + h * scale, ...extentY);
    return {
      pts,
      edges,
      scale,
      labelW,
      labelH,
      viewBox: `${left} ${top} ${right - left} ${bottom - top}`,
      svgW: right - left,
      centre: [pad + (w * scale) / 2, pad + (h * scale) / 2] as const,
    };
  }, [poly, maxW, maxH, labelScale, rulers]);
}

/** Level 5 draws its perimeter shapes larger, with the answer beside them (ML5-18). */
const LEVEL5_SHAPE_SIZE = 440;
const useShapeSize = () => (useLessonLevel() === 5 ? LEVEL5_SHAPE_SIZE : undefined);
const BESIDE_ANSWER = "grid gap-3 md:grid-cols-[minmax(0,1fr)_300px] md:items-center";

function SurveyorShape({
  task,
  size = 300,
  revealed,
  onEdgeTap,
  showLabels = true,
  selecting = null,
  height = size * 0.7,
  labelScale = 1,
  ruler,
}: {
  task: SurveyorTask;
  size?: number;
  revealed?: Set<number>;
  onEdgeTap?: (i: number) => void;
  showLabels?: boolean;
  selecting?: number | null;
  /** The tallest the shape itself may be drawn, before its labels. */
  height?: number;
  labelScale?: number;
  /** Rulers may be laid along the sides (the view holds one on any side); `side` is the one laid now, if any. */
  ruler?: { side: number | null };
}) {
  const [uid] = useState(() => Math.random().toString(36).slice(2, 9));
  const geo = useGeometry(task.poly, size, height, { labelScale, rulers: !!ruler });
  const rulerSide = ruler?.side ?? null;
  const theme = THEME[task.theme ?? "garden"] ?? THEME.garden!;
  const path = geo.pts.map((p, i) => `${i === 0 ? "M" : "L"} ${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join(" ") + " Z";
  const tappable = !!onEdgeTap;

  return (
    <div className="mx-auto" style={{ width: Math.min(size, geo.svgW + 8) }}>
      <svg viewBox={geo.viewBox} width="100%" role="img" aria-label={`${task.shapeName ?? "shape"} with labelled sides`}>
        <defs>
          <linearGradient id={`fill-${uid}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor={theme.fillHi} />
            <stop offset="1" stopColor={theme.fillLo} />
          </linearGradient>
        </defs>
        {/* land fill */}
        <path d={path} fill={`url(#fill-${uid})`} stroke={FENCE} strokeWidth={9} strokeLinejoin="round" />
        <path d={path} fill="none" stroke={FENCE_HI} strokeWidth={2.4} strokeLinejoin="round" opacity={0.7} />
        {/* centre icon — matches the labelled place, not just the theme */}
        <text x={geo.centre[0]} y={geo.centre[1] + 8} textAnchor="middle" fontSize={26} opacity={0.9}>{(task.shapeName && NAME_ICON[task.shapeName]) ?? theme.icon}</text>

        {/* edges: tap targets + labels */}
        {geo.edges.map((e, i) => {
          const asked = task.hiddenSides?.includes(i) ?? false;
          const shown = showLabels && !asked && (!revealed || revealed.has(i));
          return (
            <g key={i}>
              {tappable ? (
                <line
                  x1={e.a[0]} y1={e.a[1]} x2={e.b[0]} y2={e.b[1]}
                  stroke={selecting === i ? "#C0564E" : revealed?.has(i) ? "#5b21b6" : "rgba(226,178,58,0.9)"}
                  strokeWidth={12}
                  strokeLinecap="round"
                  style={{ cursor: "pointer" }}
                  opacity={selecting === i ? 0.75 : revealed?.has(i) ? 0.5 : 0.55}
                  // Each side is a button: Tab reaches it, Enter or Space taps it (ML5-25).
                  role="button" tabIndex={0} aria-label={`Side ${i + 1}${revealed?.has(i) ? `, ${task.sideLabels[i]} ${task.unit}` : ""}`}
                  className="outline-none focus-visible:[stroke:#C0564E]"
                  onKeyDown={(event) => { if (event.key === "Enter" || event.key === " ") { event.preventDefault(); onEdgeTap?.(i); } }}
                  onClick={() => onEdgeTap?.(i)}
                />
              ) : null}
              {rulerSide === i ? null : shown ? (
                <g style={{ filter: "drop-shadow(0 1.5px 1.5px rgba(120,80,20,0.22))" }}>
                  <rect x={e.ox - geo.labelW / 2} y={e.oy - geo.labelH / 2} width={geo.labelW} height={geo.labelH} rx={11 * labelScale} fill="#fffdf8" stroke="rgba(201,150,42,0.85)" strokeWidth={1.5} />
                  <text x={e.ox} y={e.oy + 5 * labelScale} textAnchor="middle" fontSize={12.5 * labelScale} fontWeight={900} fill="#2c1c07">{task.sideLabels[i]} {task.unit}</text>
                </g>
              ) : asked || (tappable && !revealed?.has(i)) ? (
                <text x={e.ox} y={e.oy + 5 * labelScale} textAnchor="middle" fontSize={16 * labelScale} fontWeight={900} fill="#7c4a12">?</text>
              ) : null}
            </g>
          );
        })}
        {rulerSide !== null && geo.edges[rulerSide] ? <LaidRuler edge={geo.edges[rulerSide]!} scale={geo.scale} length={task.sideLabels[rulerSide] ?? 0} /> : null}
      </svg>
    </div>
  );
}

type Edge = ReturnType<typeof useGeometry>["edges"][number];

/**
 * A ruler laid just outside one side, its 0 at a corner of the side and its numbers upright. It runs
 * past the side's far end, so the child reads the mark where the side finishes, not the ruler's end.
 */
function LaidRuler({ edge, scale, length }: { edge: Edge; scale: number; length: number }) {
  const { nx, ny } = edge;
  const { start, ux, uy } = rulerRun(edge);
  const at = (along: number, out: number): [number, number] => [start[0] + ux * along * scale + nx * out, start[1] + uy * along * scale + ny * out];
  const run = length + RULER_OVERRUN;
  const body = [at(0, RULER_GAP), at(run, RULER_GAP), at(run, RULER_GAP + RULER_DEPTH), at(0, RULER_GAP + RULER_DEPTH)];
  const fontSize = Math.min(15, Math.max(12, scale * 0.6));
  const halfSteps = Math.floor(run * 2);
  return (
    <g aria-hidden="true" pointerEvents="none">
      <path d={`M ${body.map((p) => `${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join(" L ")} Z`} fill="#F3D9A0" stroke="#9E7038" strokeWidth={1.5} strokeLinejoin="round" />
      {Array.from({ length: halfSteps + 1 }, (_, step) => {
        const whole = step % 2 === 0;
        const [x1, y1] = at(step / 2, RULER_GAP);
        const [x2, y2] = at(step / 2, RULER_GAP + (whole ? 12 : 7));
        const [tx, ty] = at(step / 2, RULER_GAP + 12 + fontSize * 0.75);
        return (
          <g key={step}>
            <line x1={x1} y1={y1} x2={x2} y2={y2} stroke="#5a3d17" strokeWidth={whole ? 1.6 : 1} />
            {whole ? <text x={tx} y={ty + fontSize * 0.35} textAnchor="middle" fontSize={fontSize} fontWeight={800} fill="#2c1c07">{step / 2}</text> : null}
          </g>
        );
      })}
    </g>
  );
}

/* ── Keypad for typed perimeter (with an add-the-sides working strip) ── */
function Keypad({ answer, unit, hint, addends, onCorrect, onWrong }: { answer: number; unit: string; hint: string; addends?: number[]; onCorrect: (response?: string) => void; onWrong: (response?: string) => void }) {
  const [typed, setTyped] = useState("");
  const [status, setStatus] = useState<"idle" | "wrong">("idle");
  const add = (d: string) => { setStatus("idle"); setTyped((c) => (c === "0" ? d : c.length >= 4 ? c : `${c}${d}`)); };
  const check = () => { if (!typed) return; if (Number(typed) === answer) onCorrect(typed); else { setStatus("wrong"); onWrong(typedQuantityWords(typed, unit)); } };
  return (
    <div className="rounded-[24px] border-2 border-[rgba(214,184,108,0.52)] bg-white p-3 shadow-sm">
      {addends && addends.length > 0 ? (
        <div className="mb-2 flex flex-wrap items-center justify-center gap-x-2 gap-y-1 rounded-[18px] border border-[rgba(214,184,108,0.5)] bg-[rgba(255,250,240,0.9)] px-3 py-2">
          {addends.map((n, i) => (
            <span key={i} className="flex items-center gap-2">
              <span className="rounded-[10px] bg-white px-2.5 py-1 text-lg font-black text-[#2c1c07] shadow-[inset_0_0_0_1px_rgba(214,184,108,0.6)]">{n}</span>
              {i < addends.length - 1 ? <span className="text-lg font-black text-[#a98b52]">+</span> : null}
            </span>
          ))}
          <span className="text-lg font-black text-[#a98b52]">=</span>
          <span className="min-w-[42px] rounded-[10px] border-2 border-dashed border-[#5b21b6]/50 px-2 py-1 text-center text-lg font-black text-[#5b21b6]">{typed || "?"}</span>
        </div>
      ) : null}
      <div className={`mb-2 flex items-center justify-center gap-2 rounded-[20px] border-2 px-4 py-2 ${status === "wrong" ? "border-[#C0564E] bg-[#FCE0E0]" : "border-[rgba(214,184,108,0.58)] bg-[#fffaf0]"}`}>
        <div className="min-w-[70px] text-center text-3xl font-black tabular-nums text-[#2c1c07]">{typed || "?"}</div>
        <div className="text-xl font-black uppercase tracking-[0.12em] text-[#7c4a12]">{unit}</div>
      </div>
      <div className="mb-2 text-center text-xs font-bold text-[#6b4d23]">{status === "wrong" ? "Add every side once more." : hint}</div>
      <div className="grid grid-cols-3 gap-2">
        {["1", "2", "3", "4", "5", "6", "7", "8", "9"].map((d) => (
          <button key={d} type="button" onClick={() => add(d)} className="rounded-[16px] border-2 border-[rgba(214,184,108,0.58)] bg-[#fff7df] py-2.5 text-2xl font-black text-[#2c1c07] shadow-sm transition hover:-translate-y-0.5">{d}</button>
        ))}
        <button type="button" onClick={() => { setStatus("idle"); setTyped(""); }} className="rounded-[16px] border-2 border-[rgba(214,184,108,0.58)] bg-white py-2.5 text-sm font-black uppercase text-[#7c4a12] shadow-sm">Clear</button>
        <button type="button" onClick={() => add("0")} className="rounded-[16px] border-2 border-[rgba(214,184,108,0.58)] bg-[#fff7df] py-2.5 text-2xl font-black text-[#2c1c07] shadow-sm">0</button>
        <button type="button" onClick={check} className="rounded-[16px] border-2 border-[#5b21b6] bg-[#5b21b6] py-2.5 text-lg font-black uppercase text-white shadow-sm transition hover:-translate-y-0.5">Go</button>
      </div>
    </div>
  );
}

function McqRow({ options, correct, unit, label = "What is the perimeter?", onCorrect, onWrong }: { options: number[]; correct: number; unit: string; label?: string; onCorrect: (response?: string) => void; onWrong: (response?: string) => void }) {
  const [wrong, setWrong] = useState<number | null>(null);
  // Levels 4 and 5 type the perimeter total instead of picking it.
  const level = useLessonLevel();
  if (level !== null && TYPED_PERIMETER_LEVELS.includes(level) && options.includes(correct)) {
    return <div className="mx-auto w-full max-w-[420px]"><MeasureTypedNumber label={label} unit={unit} answer={correct} onCorrect={onCorrect} onWrong={onWrong} /></div>;
  }
  return (
    <div className="grid grid-cols-3 gap-3">
      {options.map((n) => (
        <button key={n} type="button" onClick={() => (n === correct ? onCorrect(String(n)) : (setWrong(n), onWrong(String(n)), window.setTimeout(() => setWrong(null), 600)))} className={`relative flex min-h-[72px] items-center justify-center rounded-[24px] border-2 text-2xl font-black text-[#2c1c07] shadow-sm transition hover:-translate-y-0.5 active:scale-[0.98] ${wrong === n ? "border-[#C0564E] bg-[#FCE0E0]" : "border-[rgba(214,184,108,0.55)] bg-[#fffaf0]"}`}>
          <span className="absolute right-2 top-2 z-10"><OptionReadAloudButton text={`${n} ${unit}`} /></span>
          {n} {unit}
        </button>
      ))}
    </div>
  );
}

function IntroScene({ task, onCorrect }: { task: SurveyorTask; onCorrect: (response?: string) => void }) {
  const sum = task.sideLabels.reduce((a, b) => a + b, 0);
  const sumStr = task.sideLabels.join(" + ");
  return (
    <Shell badge={task.badgeLabel ?? "Meazurex Mission"} prompt={task.prompt} speakText={task.speakText ?? task.prompt}>
      <div className="grid gap-3 md:grid-cols-2">
        <div className="rounded-[26px] border border-[rgba(214,184,108,0.4)] bg-[rgba(255,252,245,0.96)] p-3">
          <SurveyorShape task={task} size={260} />
        </div>
        <div className="rounded-[24px] border border-[rgba(214,184,108,0.45)] bg-[rgba(255,250,240,0.96)] p-4">
          {task.introLines?.length ? (
            <>
              <div className="mb-2 text-[12px] font-black uppercase tracking-[0.16em] text-[#a98b52]">Survey engineer</div>
              {task.introLines.map((line, i) => (
                <p key={i} className={`${i === 0 ? "text-[17px] font-bold text-[#2c1c07]" : "mt-2 text-[15px] font-semibold text-[#5a4423]"} leading-snug`}>{line}</p>
              ))}
            </>
          ) : (
            <>
              <div className="mb-2 flex items-center gap-2">
                <span className="text-[12px] font-black uppercase tracking-[0.16em] text-[#a98b52]">What is perimeter?</span>
                <span className="rounded-full bg-[rgba(91,33,182,0.1)] px-2 py-0.5 text-[11px] font-black text-[#5b21b6]">all the way around</span>
              </div>
              <p className="text-[17px] font-bold leading-snug text-[#2c1c07]">
                Perimeter is the total distance <span className="font-black text-[#5b21b6]">around the outside</span> of a shape.
              </p>
              <p className="mt-2 text-[15px] font-semibold leading-snug text-[#5a4423]">
                Measure every side, then <span className="font-black">add them all together</span>. It is a length — not the space inside.
              </p>
            </>
          )}
          <div className="mt-3 rounded-[16px] border border-[rgba(214,184,108,0.5)] bg-white px-3 py-2 text-center text-lg font-black text-[#2c1c07]">
            {sumStr} = <span className="text-[#5b21b6]">{sum} {task.unit}</span>
          </div>
        </div>
      </div>
      <button type="button" onClick={() => onCorrect()} className="mx-auto flex min-h-[60px] items-center justify-center rounded-[24px] border-2 border-[rgba(180,120,20,0.55)] bg-[#fffaf0] px-8 text-xl font-black text-[#2c1c07] shadow-sm transition hover:-translate-y-0.5 active:scale-[0.98]">Let&apos;s survey! →</button>
    </Shell>
  );
}

function MeasureEveryScene({ task, onCorrect, onWrong }: { task: SurveyorTask; onCorrect: (response?: string) => void; onWrong: (response?: string) => void }) {
  const shapeSize = useShapeSize();
  const [revealed, setRevealed] = useState<Set<number>>(new Set());
  const total = task.sideLabels.length;
  const tap = (i: number) => {
    if (revealed.has(i)) return;
    const next = new Set(revealed);
    next.add(i);
    setRevealed(next);
    if (next.size === total) onCorrect();
  };
  return (
    <Shell badge={task.badgeLabel ?? "Measure Every Side"} prompt={task.prompt} speakText={task.speakText ?? task.prompt}>
      <div className="rounded-[26px] border border-[rgba(214,184,108,0.4)] bg-[rgba(255,252,245,0.96)] p-3">
        <SurveyorShape task={task} onEdgeTap={tap} revealed={revealed} size={shapeSize} />
        <p className="text-center text-[12px] font-bold uppercase tracking-[0.14em] text-[#a98b52]">Tap every side to measure it — {revealed.size}/{total} measured</p>
      </div>
    </Shell>
  );
}

/**
 * Level 4 "Measure every side": tap a side and a ruler is laid along it, its 0 at the corner; the child
 * reads where the side finishes and types its length. A wrong reading is marked wrong, with that side's
 * real length; the task is done when every side has been measured.
 */
function MeasureEveryRulerScene({ task, onCorrect, onWrong }: { task: SurveyorTask; onCorrect: (response?: string) => void; onWrong: SurveyorWrong }) {
  const [measured, setMeasured] = useState<Set<number>>(new Set());
  const [side, setSide] = useState<number | null>(null);
  const total = task.sideLabels.length;
  const length = side === null ? 0 : task.sideLabels[side]!;
  const choose = (i: number) => { if (!measured.has(i)) setSide(i); };
  const right = () => {
    if (side === null) return;
    const next = new Set(measured).add(side);
    setMeasured(next);
    setSide(null);
    if (next.size === total) onCorrect(task.sideLabels.map((n) => `${n} ${task.unit}`).join(", "));
  };
  const allMeasured = measured.size === total;
  const wrong = (typed?: string) => onWrong(typed, `${length} ${task.unit}`, `The side starts at 0 and finishes at the ${length} mark, so it is ${length} ${task.unit}.`);
  return (
    <Shell badge={task.badgeLabel ?? "Measure Every Side"} prompt={task.prompt} speakText={task.speakText ?? task.prompt}>
      <div className={BESIDE_ANSWER}>
        <div className="rounded-[26px] border border-[rgba(214,184,108,0.4)] bg-[rgba(255,252,245,0.96)] p-2">
          <SurveyorShape task={task} onEdgeTap={choose} revealed={measured} selecting={side} size={560} height={175} labelScale={1.4} ruler={{ side }} />
        </div>
        <div className="space-y-2">
          <p className="text-center text-[13px] font-black uppercase tracking-[0.12em] text-[#7c4a12]">{measured.size} of {total} sides measured</p>
          <MeasureTypedNumber
            key={side ?? "none"}
            label={side !== null ? "How long is this side?" : allMeasured ? "Every side is measured" : "Tap a ? side to lay the ruler on it"}
            unit={task.unit}
            answer={length}
            ready={side !== null}
            waitingNote={allMeasured ? "" : "Tap a side of the shape first."}
            onCorrect={right}
            onWrong={wrong}
          />
        </div>
      </div>
    </Shell>
  );
}

function CalcScene({ task, onCorrect, onWrong, assessmentMode = false }: { assessmentMode?: boolean; task: SurveyorTask; onCorrect: (response?: string) => void; onWrong: (response?: string) => void }) {
  const shapeSize = useShapeSize();
  return (
    <Shell badge={task.badgeLabel ?? "Find the Perimeter"} prompt={task.prompt} speakText={task.speakText ?? task.prompt}>
      <div className="grid gap-3 md:grid-cols-[minmax(0,1fr)_300px]">
        <div className="rounded-[26px] border border-[rgba(214,184,108,0.4)] bg-[rgba(255,252,245,0.96)] p-3"><SurveyorShape task={task} size={shapeSize} /></div>
        <Keypad answer={task.answerValue ?? task.perimeter ?? 0} unit={task.answerUnit ?? task.unit} hint={assessmentMode ? "Enter your answer." : "Add every side to find the total."} addends={assessmentMode ? undefined : task.sideLabels} onCorrect={onCorrect} onWrong={onWrong} />
      </div>
    </Shell>
  );
}

function ChooseScene({ task, onCorrect, onWrong }: { task: SurveyorTask; onCorrect: (response?: string) => void; onWrong: (response?: string) => void }) {
  const shapeSize = useShapeSize();
  return (
    <Shell badge={task.badgeLabel ?? "Choose the Perimeter"} prompt={task.prompt} speakText={task.speakText ?? task.prompt}>
      <div className={shapeSize ? BESIDE_ANSWER : "contents"}>
        <div className="rounded-[26px] border border-[rgba(214,184,108,0.4)] bg-[rgba(255,252,245,0.96)] p-3"><SurveyorShape task={task} size={shapeSize} /></div>
        <McqRow options={task.options ?? []} correct={task.correctNumber ?? 0} unit={task.unit} onCorrect={onCorrect} onWrong={onWrong} />
      </div>
    </Shell>
  );
}

function SpotMissedScene({ task, onCorrect, onWrong }: { task: SurveyorTask; onCorrect: (response?: string) => void; onWrong: (response?: string) => void }) {
  const gaugeRight = (task.answerValue ?? -1) === (task.perimeter ?? task.sideLabels.reduce((a, b) => a + b, 0));
  const [wrong, setWrong] = useState<string | null>(null);
  const opts = [
    { id: "yes", label: "Yes — that's right", correct: gaugeRight },
    { id: "no", label: "No — a side was missed", correct: !gaugeRight },
  ];
  const shapeSize = useShapeSize();
  return (
    <Shell badge={task.badgeLabel ?? "Professor Gauge's Mistake"} prompt={task.prompt} speakText={task.speakText ?? task.prompt}>
      <div className="rounded-[26px] border border-[rgba(214,184,108,0.4)] bg-[rgba(255,252,245,0.96)] p-3"><SurveyorShape task={task} size={shapeSize} /></div>
      {task.statement ? <div className="rounded-[18px] border border-[rgba(192,86,78,0.28)] bg-[rgba(252,224,224,0.5)] px-4 py-2 text-center text-lg font-black text-[#7c2d12]">{task.statement}</div> : null}
      <div className="grid grid-cols-2 gap-3">
        {opts.map((o) => (
          <button key={o.id} type="button" onClick={() => (o.correct ? onCorrect() : (setWrong(o.id), onWrong(o.label), window.setTimeout(() => setWrong(null), 600)))} className={`min-h-[70px] rounded-[24px] border-2 px-4 text-lg font-black text-[#2c1c07] shadow-sm transition hover:-translate-y-0.5 ${wrong === o.id ? "border-[#C0564E] bg-[#FCE0E0]" : "border-[rgba(214,184,108,0.55)] bg-[#fffaf0]"}`}>{o.label}</button>
        ))}
      </div>
    </Shell>
  );
}

function ProblemScene({ task, onCorrect, onWrong }: { task: SurveyorTask; onCorrect: (response?: string) => void; onWrong: (response?: string) => void }) {
  const useMcq = (task.options?.length ?? 0) > 0;
  const shapeSize = useShapeSize();
  // A park mission draws its second step (gate gap, roll, two pens) and, after a wrong answer, its working.
  const [showWorking, setShowWorking] = useState(false);
  const park = task.parkStep;
  const answerWrong = park ? (response?: string) => { setShowWorking(true); onWrong(response); } : onWrong;
  return (
    <Shell badge={task.badgeLabel ?? "Surveyor Mission"} prompt={task.prompt} speakText={task.speakText ?? task.prompt}>
      {useMcq ? (
        <div className={shapeSize ? BESIDE_ANSWER : "contents"}>
          <div className="rounded-[26px] border border-[rgba(214,184,108,0.4)] bg-[rgba(255,252,245,0.96)] p-3">
            {park ? <ParkMissionPicture task={task} park={park} working={showWorking} /> : <SurveyorShape task={task} size={shapeSize} />}
          </div>
          <McqRow options={task.options ?? []} correct={task.correctNumber ?? 0} unit={task.answerUnit ?? task.unit} label={task.answerLabel} onCorrect={onCorrect} onWrong={answerWrong} />
        </div>
      ) : (
        <div className="grid gap-3 md:grid-cols-[minmax(0,1fr)_300px]">
          <div className="rounded-[26px] border border-[rgba(214,184,108,0.4)] bg-[rgba(255,252,245,0.96)] p-3"><SurveyorShape task={task} size={shapeSize} /></div>
          <Keypad answer={task.answerValue ?? task.perimeter ?? 0} unit={task.answerUnit ?? task.unit} hint="Add every side to find the total." addends={task.sideLabels} onCorrect={onCorrect} onWrong={onWrong} />
        </div>
      )}
    </Shell>
  );
}

/* "Measure once, use twice" — two adjacent sides are pre-measured; tap each
 * opposite "?" side and choose its (equal) length, then confirm the perimeter. */
function MeasureOnceScene({ task, onCorrect, onWrong }: { task: SurveyorTask; onCorrect: (response?: string) => void; onWrong: (response?: string) => void }) {
  // Level 5 adds the sides itself: the sum is not printed, the perimeter is typed (ML5-12). Level 4 keeps it.
  const typedTotal = perimeterOnceTypedTask(useLessonLevel());
  const shapeSize = useShapeSize();
  const measured = task.measuredSides ?? [0, 1];
  const total = task.sideLabels.length;
  const [revealed, setRevealed] = useState<Set<number>>(() => new Set(measured));
  const [sel, setSel] = useState<number | null>(null);
  const [wrong, setWrong] = useState<number | null>(null);
  const options = useMemo(() => {
    const map: Record<number, number[]> = {};
    task.sideLabels.forEach((c, i) => {
      if (measured.includes(i)) return;
      const deltas = [-2, -1, 1, 2];
      let d = c + deltas[Math.floor(Math.random() * deltas.length)]!;
      if (d < 1 || d === c) d = c + 3;
      map[i] = Math.random() < 0.5 ? [c, d] : [d, c];
    });
    return map;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [task]);
  const done = revealed.size === total;
  const sum = task.sideLabels.reduce((a, b) => a + b, 0);

  const pick = (i: number, val: number) => {
    if (val === task.sideLabels[i]) {
      const next = new Set(revealed); next.add(i); setRevealed(next); setSel(null);
    } else { setWrong(val); onWrong(); window.setTimeout(() => setWrong(null), 500); }
  };

  return (
    <Shell badge={task.badgeLabel ?? "Measure Once, Use Twice"} prompt={task.prompt} speakText={task.speakText ?? task.prompt}>
      <div className="rounded-[26px] border border-[rgba(214,184,108,0.4)] bg-[rgba(255,252,245,0.96)] p-3">
        <SurveyorShape task={task} onEdgeTap={(i) => { if (!revealed.has(i)) setSel(i); }} revealed={revealed} selecting={sel} size={shapeSize} />
        {!done ? (
          <p className="text-center text-[12px] font-bold uppercase tracking-[0.14em] text-[#a98b52]">Opposite sides are equal — tap a <span className="text-[#7c4a12]">?</span> side, then choose its length</p>
        ) : null}
      </div>
      {sel !== null && !done ? (
        <div className="grid grid-cols-2 gap-3">
          {(options[sel] ?? []).map((v) => (
            <button key={v} type="button" onClick={() => pick(sel, v)} className={`min-h-[64px] rounded-[22px] border-2 text-2xl font-black text-[#2c1c07] shadow-sm transition hover:-translate-y-0.5 ${wrong === v ? "border-[#C0564E] bg-[#FCE0E0]" : "border-[rgba(214,184,108,0.55)] bg-[#fffaf0]"}`}>{v} {task.unit}</button>
          ))}
        </div>
      ) : null}
      {done && typedTotal ? (
        <div className="mx-auto w-full max-w-[420px]"><MeasureTypedNumber label="What is the perimeter?" unit={task.unit} answer={sum} onCorrect={onCorrect} onWrong={onWrong} /></div>
      ) : done ? (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-center gap-x-2 gap-y-1 rounded-[18px] border border-[rgba(214,184,108,0.5)] bg-[rgba(255,250,240,0.9)] px-3 py-2 text-lg font-black text-[#2c1c07]">
            {task.sideLabels.map((n, i) => (
              <span key={i} className="flex items-center gap-2"><span className="rounded-[10px] bg-white px-2.5 py-1 shadow-[inset_0_0_0_1px_rgba(214,184,108,0.6)]">{n}</span>{i < total - 1 ? <span className="text-[#a98b52]">+</span> : null}</span>
            ))}
            <span className="text-[#a98b52]">=</span><span className="text-[#5b21b6]">{sum} {task.unit}</span>
          </div>
          <button type="button" onClick={() => onCorrect()} className="mx-auto flex min-h-[58px] items-center justify-center rounded-[24px] border-2 border-[#5b21b6] bg-[#5b21b6] px-8 text-lg font-black uppercase text-white shadow-sm transition hover:-translate-y-0.5">Confirm — {sum} {task.unit}</button>
        </div>
      ) : null}
    </Shell>
  );
}

export function MeasurelandsSurveyorCard({ task, onCorrect, onWrong, assessmentMode = false }: { assessmentMode?: boolean; task: SurveyorTask; onCorrect: (response?: string) => void; onWrong: SurveyorWrong }) {
  const level = useLessonLevel();
  if (task.scene === "intro") return <IntroScene task={task} onCorrect={onCorrect} />;
  if (task.scene === "measureEvery" && level === MEASURELANDS_L4_HANDS_ON_LEVEL) return <MeasureEveryRulerScene task={task} onCorrect={onCorrect} onWrong={onWrong} />;
  if (task.scene === "measureEvery") return <MeasureEveryScene task={task} onCorrect={onCorrect} onWrong={onWrong} />;
  if (task.scene === "measureOnce") return <MeasureOnceScene task={task} onCorrect={onCorrect} onWrong={onWrong} />;
  if (task.scene === "choose") return <ChooseScene task={task} onCorrect={onCorrect} onWrong={onWrong} />;
  if (task.scene === "spotMissed") return <SpotMissedScene task={task} onCorrect={onCorrect} onWrong={onWrong} />;
  if (task.scene === "problem") return <ProblemScene task={task} onCorrect={onCorrect} onWrong={onWrong} />;
  return <CalcScene task={task} onCorrect={onCorrect} onWrong={onWrong} assessmentMode={assessmentMode} />;
}
